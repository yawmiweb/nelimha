import Link from "next/link";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { addRoleAction, renameUserAction } from "../actions";
import { StyledSelect } from "@/components/StyledSelect";
import { AccountId } from "@/components/AccountId";
import { idOf, looksLikeId, usersMatchingId } from "@/lib/account-id";
import { ar, fmtDate } from "@/lib/format";
import { plainGrade } from "@/lib/format";

const ROLES = [["student", "طالب"], ["parent", "ولي أمر"], ["teacher", "مدرس"], ["teacher_team", "فريق مدرس"], ["freelancer", "فريلانسر"], ["support", "دعم"], ["admin", "إدارة"]];

const ROLE_AR: Record<string, string> = { student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس", freelancer: "فريلانسر", academy: "فريلانسر", admin: "إدارة", support: "دعم", team: "فريق" };

/** كل تبويب بيجمع أكتر من دور لو الدور من عيلة واحدة (الفريق والإدارة مثلًا). */
const TABS = [
  { key: "students", label: "الطلاب", roles: ["student"] },
  { key: "teachers", label: "المدرسين", roles: ["teacher"] },
  { key: "team", label: "الفريق والإدارة", roles: ["admin", "support", "teacher_team", "freelancer"] },
  { key: "parents", label: "أولياء الأمور", roles: ["parent"] },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const SUB_QUERY = `(SELECT s.ends_at FROM subscriptions s WHERE s.student_user_id = u.id AND s.status = 'active'
   ORDER BY s.created_at DESC LIMIT 1)`;

const SELECT: Record<TabKey, string> = {
  students: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles, ${SUB_QUERY} AS sub_ends,
      g.name_ar AS grade_name
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN grade_levels g ON g.id = sp.grade_level_id`,
  teachers: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles,
      tp.specialty, tp.status AS teacher_status, tp.display_name
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id
    LEFT JOIN teacher_profiles tp ON tp.user_id = u.id`,
  team: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles,
      (SELECT GROUP_CONCAT(tm.role_title, ' · ') FROM admin_team_members tm WHERE tm.user_id = u.id AND tm.status = 'active') AS admin_titles,
      (SELECT GROUP_CONCAT(DISTINCT tm2.admin_user_id) FROM admin_team_members tm2 WHERE tm2.user_id = u.id AND tm2.status = 'active') AS reports_to
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id`,
  parents: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles,
      (SELECT GROUP_CONCAT(cu.full_name, ' · ') FROM parent_student_links l JOIN users cu ON cu.id = l.student_user_id
        WHERE l.parent_user_id = u.id) AS children
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id`,
};

const WHERE_ROLE: Record<TabKey, string> = {
  students: `u.id IN (SELECT user_id FROM user_roles WHERE role = 'student')`,
  teachers: `u.id IN (SELECT user_id FROM user_roles WHERE role = 'teacher')`,
  team: `u.id IN (SELECT user_id FROM user_roles WHERE role IN ('admin','support','teacher_team','freelancer'))`,
  parents: `u.id IN (SELECT user_id FROM user_roles WHERE role = 'parent')`,
};

function NameCell({ name, userId }: { name: string; userId: string }) {
  return (
    <details className="rename">
      <summary>
        <span className="strong">{name}</span>
        <span className="rename-hint">تصحيح</span>
      </summary>
      <form action={renameUserAction} className="row gap-4 rename-form">
        <input type="hidden" name="userId" value={userId} />
        <input className="input" name="full_name" defaultValue={name} aria-label="الاسم الرباعي" placeholder="الاسم رباعي" />
        <SubmitButton className="btn btn-ghost btn-sm">حفظ</SubmitButton>
      </form>
    </details>
  );
}

function RoleForm({ userId, current }: { userId: string; current?: string }) {
  // القايمة بتبدأ من دور الحساب نفسه، مش من «طالب» لكل الناس.
  const first = (current ?? "").split(",").filter(Boolean)[0] ?? "";
  return (
    <form action={addRoleAction} className="row gap-4">
      <input type="hidden" name="userId" value={userId} />
      <StyledSelect className="select" name="role" defaultValue={first} aria-label="الدور المطلوب منحه" style={{ minHeight: 34, fontSize: ".78rem" }}>
        <option value="" disabled>اختر دورًا</option>
        {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </StyledSelect>
      <SubmitButton className="btn btn-ghost btn-sm">إضافة</SubmitButton>
    </form>
  );
}

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ saved?: string; q?: string; error?: string; tab?: string }> }) {
  const sp = await searchParams;
  const admin = await requireAdminArea("/app/admin/users", ["admin"]);
  const tab: TabKey = (TABS.find((t) => t.key === sp.tab)?.key ?? "students") as TabKey;
  const q = sp.q?.trim();

  const scope = admin.is_demo ? "u.is_demo = 1" : "1 = 1";
  const where: string[] = [scope, WHERE_ROLE[tab]];
  const params: any[] = [];
  const idQuery = q && looksLikeId(q);
  if (q && !idQuery) { where.push("(u.full_name LIKE ? OR u.phone LIKE ?)"); params.push(`%${q}%`, `%${q}%`); }

  let users = all<any>(
    `${SELECT[tab]} WHERE ${where.join(" AND ")} GROUP BY u.id ORDER BY u.created_at DESC LIMIT 100`,
    ...params
  );
  if (idQuery) {
    const hits = new Set(usersMatchingId(users, q!));
    users = users.filter((u) => hits.has(u.id));
  }

  // العدّادات من الداتابيز نفسها، مش محسوبة من القايمة المحمّلة.
  const counts = all<any>(
    `SELECT r.role, COUNT(*) c FROM user_roles r JOIN users u ON u.id = r.user_id
      WHERE ${scope} GROUP BY r.role`
  );
  const countFor = (roles: readonly string[]) => counts.filter((c) => roles.includes(c.role)).reduce((s, c) => s + Number(c.c), 0);

  const shortNames = tab === "students" ? users.filter((u) => String(u.full_name ?? "").trim().split(/\s+/).length < 4).length : 0;
  const tabHref = (k: TabKey) => `/app/admin/users?tab=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="page stack gap-14">
      <PageHead title="المستخدمون والأدوار" sub="كل نوع حساب في تبويبه، والدور بيتغير من نفس السطر." />

      {sp.saved ? <Alert tone="success">تم تحديث البيانات.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <div className="admintabs">
        {TABS.map((t) => (
          <Link key={t.key} href={tabHref(t.key)} className={`admintab${t.key === tab ? " on" : ""}`}>
            {t.label}
            <span className="admintab-n">{ar(countFor(t.roles))}</span>
          </Link>
        ))}
      </div>

      <form className="card card-pad row gap-8">
        <input type="hidden" name="tab" value={tab} />
        <input className="input" name="q" defaultValue={q ?? ""} placeholder="بحث بالاسم أو الهاتف أو كود الحساب" />
        <SubmitButton className="btn btn-outline btn-sm">بحث</SubmitButton>
      </form>

      {shortNames > 0 ? (
        <Alert tone="info">{ar(shortNames)} حساب اسمه أقل من أربع كلمات. اضغط «تصحيح» جنب الاسم لتعديله.</Alert>
      ) : null}

      <div className="table-wrap">
        <table className="table">
          {tab === "students" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>الصف</th><th>الاشتراك</th><th>الحالة</th><th>منح دور</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><NameCell name={u.full_name} userId={u.id} /></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{u.grade_name ? plainGrade(u.grade_name) : <span className="xs muted">مش محدد</span>}</td>
                    <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{u.sub_ends ? `نشط حتى ${fmtDate(u.sub_ends)}` : "مفيش اشتراك"}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td><RoleForm userId={u.id} current={u.roles} /></td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}

          {tab === "teachers" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>المادة</th><th>حالة الطلب</th><th>الحالة</th><th>منح دور</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><NameCell name={u.full_name} userId={u.id} /></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{u.specialty || <span className="xs muted">مش محددة</span>}</td>
                    <td>{u.teacher_status ? <StatusBadge value={u.teacher_status} /> : <span className="xs muted">مفيش ملف</span>}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td><RoleForm userId={u.id} current={u.roles} /></td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}

          {tab === "team" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>الدور</th><th>المسؤولية</th><th>الحالة</th><th>منح دور</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><NameCell name={u.full_name} userId={u.id} /></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{(u.roles ?? "").split(",").filter(Boolean).map((r: string) => ROLE_AR[r] ?? r).join(" · ")}</td>
                    <td className="small">{u.admin_titles || <span className="xs muted">حساب كامل</span>}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td><RoleForm userId={u.id} current={u.roles} /></td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}

          {tab === "parents" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>الطالب المرتبط</th><th>الحالة</th><th>منح دور</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><NameCell name={u.full_name} userId={u.id} /></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{u.children || <span className="xs muted">مفيش طالب مرتبط</span>}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td><RoleForm userId={u.id} current={u.roles} /></td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}
        </table>
        {users.length === 0 ? <p className="empty-row xs muted">مفيش حسابات في التبويب ده{q ? " بالبحث ده" : ""}.</p> : null}
      </div>
    </div>
  );
}
