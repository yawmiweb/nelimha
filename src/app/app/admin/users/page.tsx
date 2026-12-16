import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { addRoleAction } from "../actions";
import { StyledSelect } from "@/components/StyledSelect";

const ROLES = [["student", "طالب"], ["parent", "ولي أمر"], ["teacher", "مدرس"], ["teacher_team", "فريق مدرس"], ["freelancer", "فريلانسر"], ["support", "دعم"], ["admin", "إدارة"]];

const ROLE_AR: Record<string, string> = { student: "طالب", parent: "ولي أمر", teacher: "مدرس", academy: "أكاديمية", admin: "إدارة", support: "دعم", team: "فريق" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ saved?: string; q?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/users");
  const q = sp.q?.trim();
  const users = all<any>(
    `SELECT u.*, GROUP_CONCAT(r.role) AS roles FROM users u LEFT JOIN user_roles r ON r.user_id = u.id
     ${q ? "WHERE u.full_name LIKE ? OR u.phone LIKE ?" : ""}
     GROUP BY u.id ORDER BY u.created_at DESC LIMIT 100`,
    ...(q ? [`%${q}%`, `%${q}%`] : [])
  );
  return (
    <div className="page">
      <PageHead title="المستخدمون والأدوار" sub="إدارة الأدوار بأقل صلاحية لازمة" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم تحديث الدور.</Alert></div> : null}
      <form className="card card-pad row gap-8" style={{ marginBottom: 14 }}>
        <input className="input" name="q" defaultValue={q ?? ""} placeholder="بحث بالاسم أو الهاتف" />
        <SubmitButton className="btn btn-outline btn-sm">بحث</SubmitButton>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>الاسم</th><th>الهاتف</th><th>الأدوار</th><th>الحالة</th><th>منح دور</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="strong">{u.full_name}</td>
                <td className="mono small">{u.phone}</td>
                <td className="small">{(u.roles ?? "").split(",").filter(Boolean).map((r: string) => ROLE_AR[r] ?? r).join(" · ")}</td>
                <td><StatusBadge value={u.status} /></td>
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
