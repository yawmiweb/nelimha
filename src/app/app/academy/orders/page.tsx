import { PageHead, StatusBadge, Empty } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtDateTime, money } from "@/lib/format";
import { Receipt } from "lucide-react";

export default async function AcademyOrders() {
  const user = await requireRoles(["academy"], "/app/academy/orders");
  const orders = all<any>(
    `SELECT o.*, u.full_name, c.title AS course_title FROM subscription_orders o
     JOIN courses c ON c.id = o.course_id JOIN users u ON u.id = o.student_user_id
     WHERE c.academy_user_id = ? OR c.teacher_user_id = ? ORDER BY o.created_at DESC`, user.id, user.id
  );
  return (
    <div className="page">
      <PageHead title="الاشتراكات" sub="طلبات الدفع المرتبطة بكورسات الأكاديمية" />
      {orders.length === 0 ? <div className="card"><Empty title="لا طلبات" icon={<Receipt size={20} />} /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الطالب</th><th>الكورس</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.full_name}</td>
                  <td className="small muted">{o.course_title}</td>
                  <td>{money(o.amount_cents)}</td>
                  <td><StatusBadge value={o.status} /></td>
                  <td className="xs muted">{fmtDateTime(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
