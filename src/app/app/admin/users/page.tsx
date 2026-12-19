import Link from "next/link";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { manualEnrollAction, refreshAccountAction, renameUserAction } from "../actions";
import { AccountId } from "@/components/AccountId";
import { idOf, looksLikeId, usersMatchingId } from "@/lib/account-id";
import { ar, fmtDate } from "@/lib/format";
import { plainGrade } from "@/lib/format";

const ROLE_AR: Record<string, string> = { student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس", freelancer: "فريلانسر", academy: "فريلانسر", admin: "إدارة", support: "دعم", team: "فريق" };

/** كل تبويب بيجمع أكتر من دور لو الدور من عيلة واحدة (الفريق والإدارة مثلًا). */
const TABS = [
  { key: "students", label: "الطلاب", roles: ["student"] },
  { key: "teachers", label: "المدرسين", roles: ["teacher"] },
  { key: "admin", label: "الإدارة", roles: ["admin", "support", "teacher_team"] },
  { key: "freelancer", label: "الفريلانسر", roles: ["freelancer"] },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const SUB_QUERY = `(SELECT s.ends_at FROM subscriptions s WHERE s.student_user_id = u.id AND s.status = 'active'
   ORDER BY s.created_at DESC LIMIT 1)`;

const SELECT: Record<TabKey, string> = {
  students: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles, ${SUB_QUERY} AS sub_ends,
      g.name_ar AS grade_name, sp.guardian_phone
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN grade_levels g ON g.id = sp.grade_level_id`,
  teachers: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles,
      tp.specialty, tp.status AS teacher_status, tp.display_name
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id
    LEFT JOIN teacher_profiles tp ON tp.user_id = u.id`,
  admin: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles,
      (SELECT GROUP_CONCAT(tm.role_title, ' · ') FROM admin_team_members tm WHERE tm.user_id = u.id AND tm.status = 'active') AS admin_titles,
      (SELECT GROUP_CONCAT(DISTINCT tm2.admin_user_id) FROM admin_team_members tm2 WHERE tm2.user_id = u.id AND tm2.status = 'active') AS reports_to
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id`,
  freelancer: `SELECT u.*, GROUP_CONCAT(DISTINCT r.role) AS roles,
      (SELECT GROUP_CONCAT(fr.title, ' · ') FROM freelance_deals fd JOIN freelance_requests fr ON fr.id = fd.request_id WHERE fd.freelancer_user_id = u.id) AS deals
    FROM users u
    LEFT JOIN user_roles r ON r.user_id = u.id`,
};

const WHERE_ROLE: Record<TabKey, string> = {
  students: `u.id IN (SELECT user_id FROM user_roles WHERE role = 'student')`,
  teachers: `u.id IN (SELECT user_id FROM user_roles WHERE role = 'teacher')`,
  admin: `u.id IN (SELECT user_id FROM user_roles WHERE role IN ('admin','support','teacher_team'))`,
  freelancer: `u.id IN (SELECT user_id FROM user_roles WHERE role = 'freelancer')`,
};

/** تعديل بيانات الحساب: لينك بيفتح فورم بعرض الصفحة فوق الجدول، مش جوه خلية ضيقة. */
function EditPill({ user, tab }: { user: any; tab: string }) {
  return (
    <Link href={`/app/admin/users?tab=${tab}&edit=${user.id}`} className="rename-hint">تعديل</Link>
  );
}

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ saved?: string; q?: string; error?: string; tab?: string; edit?: string }> }) {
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

  const courses = all<any>("SELECT id, title FROM courses WHERE status = 'published' ORDER BY title LIMIT 200");
  // الحساب المفتوح للتعديل: بنجيبه من نفس نطاق الصلاحية، مش أي id جاي في اللينك.
  const editing = sp.edit ? users.find((u) => u.id === sp.edit) ?? null : null;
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

      <form className="card card-pad row gap-8 search-card">
        <input type="hidden" name="tab" value={tab} />
        <input className="input" name="q" defaultValue={q ?? ""} placeholder="بحث بالاسم أو الهاتف أو كود الحساب" />
        <SubmitButton className="btn btn-outline btn-sm">بحث</SubmitButton>
      </form>

      {shortNames > 0 ? (
        <Alert tone="info">{ar(shortNames)} حساب اسمه أقل من أربع كلمات. اضغط «تعديل» جنب الاسم لتعديله.</Alert>
      ) : null}

      {editing ? (
        <section className="card card-pad stack gap-10">
          <div className="row between wrap gap-8">
            <h3 className="strong" style={{ margin: 0 }}>بيانات حساب {editing.full_name}</h3>
            <Link href={`/app/admin/users?tab=${tab}`} className="btn btn-ghost btn-sm">إغلاق</Link>
          </div>
          <form action={renameUserAction} className="edit-grid">
            <input type="hidden" name="userId" value={editing.id} />
            <input type="hidden" name="tab" value={tab} />
            <label className="field"><span className="label">الاسم الرباعي</span>
              <input className="input" name="full_name" defaultValue={editing.full_name ?? ""} required /></label>
            <label className="field"><span className="label">هاتف الطالب</span>
              <input className="input" name="phone" defaultValue={editing.phone ?? ""} dir="ltr" /></label>
            <label className="field"><span className="label">هاتف ولي الأمر</span>
              <input className="input" name="guardian_phone" defaultValue={editing.guardian_phone ?? ""} dir="ltr" placeholder="لو الحساب طالب" /></label>
            <label className="field"><span className="label">كلمة سر جديدة</span>
              <input className="input" name="password" type="password" autoComplete="new-password" dir="ltr" placeholder="اتركها فاضية لو مش عايز تغيّرها" /></label>
            <div className="row gap-10 edit-actions">
              {editing.status !== "active" ? (
                <label className="row gap-6 xs"><input type="checkbox" name="activate" value="1" /> فعّل الحساب</label>
              ) : null}
              <SubmitButton className="btn btn-primary btn-sm">حفظ البيانات</SubmitButton>
            </div>
          </form>

          <div className="stack gap-10" style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
            <span className="strong">حل مشاكل الحساب</span>
            <div className="row gap-8 wrap">
              <form action={refreshAccountAction}>
                <input type="hidden" name="userId" value={editing.id} />
                <input type="hidden" name="tab" value={tab} />
                <SubmitButton className="btn btn-outline btn-sm">تحديث حالة الحساب</SubmitButton>
              </form>
              <span className="xs muted">يقفل الاشتراكات المنتهية ويظبط رصيد المحفظة على حركاته.</span>
            </div>
            <form action={manualEnrollAction} className="stack gap-8" style={{ borderTop: "1px dashed var(--line)", paddingTop: 10 }}>
              <input type="hidden" name="userId" value={editing.id} />
              <input type="hidden" name="tab" value={tab} />
              <span className="small strong">دفع فلوس وموصلتش، أو مش قادر يشترك</span>
              <div className="edit-grid">
                <label className="field"><span className="label">الكورس</span>
                  <select className="input" name="courseId" defaultValue="">
                    <option value="">اختار الكورس</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </label>
                <label className="field"><span className="label">المبلغ المدفوع (اختياري)</span>
                  <input className="input" name="amount" inputMode="numeric" placeholder="مثال: 200" dir="ltr" /></label>
                <label className="field"><span className="label">رقم الإيصال (اختياري)</span>
                  <input className="input" name="receipt" placeholder="مثال: 45812" dir="ltr" /></label>
                <label className="field"><span className="label">ملاحظة</span>
                  <input className="input" name="note" placeholder="مثال: تحويل إنستاباي بتاريخ اليوم" /></label>
                <div className="row gap-10 edit-actions">
                  <SubmitButton className="btn btn-primary btn-sm">فعّل الاشتراك يدوي</SubmitButton>
                </div>
              </div>
              <span className="xs muted">الدفعة تتسجل باسمك في حركات المحفظة، والتفعيل يتسجل في سجل النشاط.</span>
            </form>
          </div>
        </section>
      ) : null}

      <div className="table-wrap">
        <table className="table">
          {tab === "students" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>الصف</th><th>الاشتراك</th><th>الحالة</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="row gap-8"><span className="strong">{u.full_name}</span><EditPill user={u} tab={tab} /></span></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{u.grade_name ? plainGrade(u.grade_name) : <span className="xs muted">مش محدد</span>}</td>
                    <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{u.sub_ends ? `نشط حتى ${fmtDate(u.sub_ends)}` : "مفيش اشتراك"}</td>
                    <td><StatusBadge value={u.status} /></td>
                    
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}

          {tab === "teachers" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>المادة</th><th>حالة الطلب</th><th>الحالة</th><th>البيانات</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="row gap-8"><span className="strong">{u.full_name}</span><EditPill user={u} tab={tab} /></span></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{u.specialty || <span className="xs muted">مش محددة</span>}</td>
                    <td>{u.teacher_status ? <StatusBadge value={u.teacher_status} /> : <span className="xs muted">مفيش ملف</span>}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td className="xs muted">الاسم والهاتف</td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}

          {tab === "admin" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>الدور</th><th>المسؤولية</th><th>الحالة</th><th>البيانات</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="row gap-8"><span className="strong">{u.full_name}</span><EditPill user={u} tab={tab} /></span></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{(u.roles ?? "").split(",").filter(Boolean).map((r: string) => ROLE_AR[r] ?? r).join(" · ")}</td>
                    <td className="small">{u.admin_titles || <span className="xs muted">حساب كامل</span>}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td className="xs muted">الاسم والهاتف</td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : null}

          {tab === "freelancer" ? (
            <>
              <thead><tr><th>الاسم</th><th>الكود</th><th>الهاتف</th><th>الطالب المرتبط</th><th>الحالة</th><th>البيانات</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="row gap-8"><span className="strong">{u.full_name}</span><EditPill user={u} tab={tab} /></span></td>
                    <td><AccountId id={idOf(u)} /></td>
                    <td className="mono small">{u.phone}</td>
                    <td className="small">{u.deals || <span className="xs muted">مفيش اتفاقات</span>}</td>
                    <td><StatusBadge value={u.status} /></td>
                    <td className="xs muted">الاسم والهاتف</td>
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
