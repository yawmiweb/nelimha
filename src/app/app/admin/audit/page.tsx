import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export default async function AuditPage() {
  const staff = await requireRoles(["admin", "support"], "/app/admin/audit");
  const rows = all<any>(
    `SELECT a.*, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     ${staff.is_demo ? "WHERE u.is_demo = 1" : ""} ORDER BY a.created_at DESC LIMIT 200`
  );
  return (
    <div className="page">
      <PageHead title="سجل التدقيق" sub="كل عملية حساسة: من فعلها، ومتى، وعلى أي عنصر" />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>الوقت</th><th>الفاعل</th><th>العملية</th><th>النوع</th><th>المعرف</th><th>تفاصيل</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(r.created_at)}</td>
                <td className="small" style={{ whiteSpace: "nowrap" }}>{r.full_name ?? "النظام"}</td>
                <td className="small mono" style={{ whiteSpace: "nowrap" }}>{r.action}</td>
                <td className="small muted">{r.entity_type}</td>
                <td className="xs mono muted">{r.entity_id}</td>
                <td className="xs mono muted">
                  <span dir="ltr" title={r.meta_json ?? ""} style={{ display: "inline-block", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "middle" }}>{r.meta_json}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
