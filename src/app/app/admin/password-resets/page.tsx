import { PageHead, Empty, Alert } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { SetPasswordForm } from "@/components/SetPasswordForm";

export const dynamic = "force-dynamic";

export default async function PasswordResetsPage() {
  await requireAdminArea("/app/admin/password-resets", ["admin"]);
  const open = all<any>(
    `SELECT r.*, u.full_name, u.phone, u.email FROM password_reset_requests r
     JOIN users u ON u.id = r.user_id
     WHERE r.status = 'open' ORDER BY r.created_at ASC`
  );
  const done = all<any>(
    `SELECT r.*, u.full_name FROM password_reset_requests r
     JOIN users u ON u.id = r.user_id
     WHERE r.status <> 'open' ORDER BY r.handled_at DESC LIMIT 20`
  );

  return (
    <div className="page">
      <PageHead title="استعادة كلمة المرور" sub="طلبات وصلت من صفحة الاستعادة، الإدارة بتعيّن كلمة مرور جديدة" />
      <Alert tone="info">
        كلمة المرور الجديدة بتظهر مرة واحدة ليك وقت التعيين، وبتتخزن مشفّرة بس. بلّغ صاحب الحساب يغيّرها بعد أول دخول.
      </Alert>
      <section className="stack gap-12" style={{ marginTop: 14 }}>
        {open.length === 0 ? (
          <div className="card"><Empty title="مفيش طلبات استعادة مفتوحة" hint="أي طالب يطلب استعادة كلمة المرور هيتحط هنا لحد ما تتحل." /></div>
        ) : (
          open.map((r) => (
            <div key={r.id} className="card card-pad stack gap-10">
              <div className="row between wrap gap-8">
                <span className="strong">{r.full_name}</span>
                <span className="xs muted">{fmtDateTime(r.created_at)}</span>
              </div>
              <div className="row gap-12 wrap small muted">
                <span className="mono">{r.phone ?? "غير محدد"}</span>
                <span className="mono">{r.email ?? "غير محدد"}</span>
                <span className="xs">الطريق: {r.channel === "email" ? "بريد" : "دعم"}</span>
              </div>
              <SetPasswordForm requestId={r.id} userName={r.full_name} />
            </div>
          ))
        )}
      </section>

      {done.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h3>طلبات اتعالجت</h3></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الاسم</th><th>الحالة</th><th>وقت المعالجة</th></tr></thead>
              <tbody>
                {done.map((r) => (
                  <tr key={r.id}>
                    <td>{r.full_name}</td>
                    <td className="small muted">{r.status === "handled" ? "اتعالج" : r.status}</td>
                    <td className="xs muted">{r.handled_at ? fmtDateTime(r.handled_at) : "غير محدد"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
