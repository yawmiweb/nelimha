import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { addRoleAction, renameUserAction } from "../actions";
import { StyledSelect } from "@/components/StyledSelect";
import { AccountId } from "@/components/AccountId";
import { idOf, looksLikeId, usersMatchingId } from "@/lib/account-id";
import { ar, fmtDate } from "@/lib/format";

const ROLES = [["student", "طالب"], ["parent", "ولي أمر"], ["teacher", "مدرس"], ["teacher_team", "فريق مدرس"], ["freelancer", "فريلانسر"], ["support", "دعم"], ["admin", "إدارة"]];

const ROLE_AR: Record<string, string> = { student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس", freelancer: "فريلانسر", academy: "فريلانسر", admin: "إدارة", support: "دعم", team: "فريق" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ saved?: string; q?: string; error?: string }> }) {
  const sp = await searchParams;
  const admin = await requireAdminArea("/app/admin/users", ["admin"]);
  const q = sp.q?.trim();
  // جلسة تجريبية: حسابات العرض بس، مفيش أي متقدم حقيقي في القايمة.
  const where: string[] = [];
  const params: any[] = [];
  if (admin.is_demo) where.push("u.is_demo = 1");
  const idQuery = q && looksLikeId(q);
  if (q && !idQuery) { where.push("(u.full_name LIKE ? OR u.phone LIKE ?)"); params.push(`%${q}%`, `%${q}%`); }
  let users = all<any>(
    `SELECT u.*, GROUP_CONCAT(r.role) AS roles,
            (SELECT s.ends_at FROM subscriptions s WHERE s.student_user_id = u.id AND s.status = 'active'
              ORDER BY s.created_at DESC LIMIT 1) AS sub_ends
       FROM users u LEFT JOIN user_roles r ON r.user_id = u.id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     GROUP BY u.id ORDER BY u.created_at DESC LIMIT 100`,
    ...params
  );
  // بحث بالـID: بيتحسب من معرّف المستخدم، فبنطابق على القايمة المحمّلة (نفس نطاق الصلاحية).
  if (idQuery) {
    const hits = new Set(usersMatchingId(users, q!));
    users = users.filter((u) => hits.has(u.id));
  }
  // حسابات قديمة اتسجلت باسم مقطعين: بنعدّها بس، ومفيش تغيير تلقائي لاسم حد.
  const shortNames = users.filter((u) => String(u.full_name ?? "").trim().split(/\s+/).length < 4).length;
  return (
    <div className="page">
      <PageHead title="المستخدمون والأدوار" sub="إدارة الأدوار بأقل صلاحية لازمة" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم تحديث البيانات.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {shortNames > 0 ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="info">{ar(shortNames)} حساب اسمه أقل من أربع كلمات. صحّح الاسم من عمود «تصحيح الاسم».</Alert>
        </div>
      ) : null}
      <form className="card card-pad row gap-8" style={{ marginBottom: 14 }}>
        <input className="input" name="q" defaultValue={q ?? ""} placeholder="بحث بالاسم أو الهاتف أو كود الحساب" />
        <SubmitButton className="btn btn-outline btn-sm">بحث</SubmitButton>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>الاسم</th><th>تصحيح الاسم</th><th>الكود</th><th>الهاتف</th><th>الأدوار</th><th>الحالة</th><th>الاشتراك</th><th>منح دور</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="strong">{u.full_name}</td>
                <td>
                  <form action={renameUserAction} className="row gap-4">
                    <input type="hidden" name="userId" value={u.id} />
                    <input className="input" name="full_name" defaultValue={u.full_name ?? ""} aria-label="الاسم الرباعي" style={{ minHeight: 34, fontSize: ".78rem", minWidth: 170 }} />
                    <SubmitButton className="btn btn-ghost btn-sm">حفظ</SubmitButton>
                  </form>
                </td>
                <td><AccountId id={idOf(u)} /></td>
                <td className="mono small">{u.phone}</td>
                <td className="small">{(() => {
                  const list = (u.roles ?? "").split(",").filter(Boolean).map((r: string) => ROLE_AR[r] ?? r);
                  // حساب من غير دور = حساب مش قادر يعمل حاجة؛ بنقولها بدل خلية فاضية.
                  return list.length ? list.join(" · ") : <span className="xs muted">مفيش دور</span>;
                })()}</td>
                <td><StatusBadge value={u.status} /></td>
                <td className="xs muted" style={{ whiteSpace: "nowrap" }}>
                  {u.sub_ends ? `اشتراك نشط حتى ${fmtDate(u.sub_ends)}` : "مفيش اشتراك"}
                </td>
                <td>
                  <form action={addRoleAction} className="row gap-4">
                    <input type="hidden" name="userId" value={u.id} />
                    <StyledSelect className="select" name="role" defaultValue="student" aria-label="الدور المطلوب منحه" style={{ minHeight: 34, fontSize: ".78rem" }}>
                      <option value="" disabled>اختر دورًا</option>
                      {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </StyledSelect>
                    <SubmitButton className="btn btn-ghost btn-sm">إضافة</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
