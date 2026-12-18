import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";

/** مسار تشخيص مؤقت (قراءة بس): أعمدة audit_logs وآخر 5 صفوف. بيتشال بعد الفحص. */
export const dynamic = "force-dynamic";

export default async function DbCheck() {
  await requireRoles(["admin"], "/app/admin/dbcheck");
  const cols = all<any>(`SELECT * FROM pragma_table_info('audit_logs')`);
  const rows = all<any>(`SELECT id, action, entity_type, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 5`);
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="فحص جدول التدقيق" sub="أعمدة الجدول وآخر 5 صفوف — قراءة فقط" />
      <div className="table-wrap" style={{ marginBottom: 18 }}>
        <table className="table">
          <thead><tr><th>العمود</th><th>النوع</th><th>nullable</th><th>الافتراضي</th></tr></thead>
          <tbody>
            {cols.map((c) => (
              <tr key={c.name}>
                <td className="small strong">{c.name}</td>
                <td className="small">{c.type || "—"}</td>
                <td className="small">{Number(c.notnull) === 1 ? "لأ" : "أيوه"}</td>
                <td className="small">{c.dflt_value ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>الوقت</th><th>action</th><th>نوع العنصر</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{String(r.created_at)}</td>
                <td className="small mono" dir="ltr">{r.action === null ? "NULL" : r.action === "" ? "(فاضي)" : String(r.action)}</td>
                <td className="small">{r.entity_type ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
