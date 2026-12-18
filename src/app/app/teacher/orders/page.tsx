import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { reviewOrderAction } from "../actions";
import { fmtDateTime, money } from "@/lib/format";
import { Wallet } from "lucide-react";
import Link from "next/link";
import { studentLimitBlock } from "@/lib/plans";

export default async function TeacherOrders({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], "/app/teacher/orders");
  const orders = all<any>(
    `SELECT o.*, u.full_name, u.phone, c.title AS course_title, pm.label AS method_label,
            (SELECT asset_id FROM payment_proofs p WHERE p.order_id = o.id ORDER BY created_at DESC LIMIT 1) AS proof_asset,
            (SELECT transaction_ref FROM payment_proofs p WHERE p.order_id = o.id ORDER BY created_at DESC LIMIT 1) AS tx_ref
     FROM subscription_orders o JOIN courses c ON c.id = o.course_id JOIN users u ON u.id = o.student_user_id
     LEFT JOIN teacher_payment_methods pm ON pm.id = o.payment_method_id
     WHERE c.teacher_user_id = ? ORDER BY o.created_at DESC`, user.id
  );
  const pending = orders.filter((o) => ["proof_uploaded", "under_review", "awaiting_payment"].includes(o.status));
  // لو الخطة واقفة عند حد الطلاب، بنقولها للمدرس قبل ما يدوس — مش بعده.
  const blockFor = new Map<string, string>();
  for (const o of pending) {
    const block = studentLimitBlock(user.id, o.student_user_id);
    if (block) blockFor.set(o.id, block);
  }
  const history = orders.filter((o) => !pending.includes(o));

  return (
    <div className="page">
      <PageHead title="طلبات الاشتراك" sub="راجع إثبات التحويل قبل تفعيل الكورس — لا تفعيل تلقائي" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم تحديث الطلب.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <section className="stack gap-12">
        {pending.length === 0 ? <div className="card"><Empty title="لا طلبات معلقة" icon={<Wallet size={20} />} /></div> : pending.map((o) => (
          <div key={o.id} className="card card-pad stack gap-8">
            <div className="row between wrap gap-8">
              <span className="strong">{o.full_name} — {o.course_title}</span>
              <StatusBadge value={o.status} />
            </div>
            <div className="meta-line small muted">
              <span className="nowrap">رقم الطلب: <span className="mono">{o.reference}</span></span>
              <span className="nowrap">المبلغ: {money(o.amount_cents)}</span>
              <span className="nowrap">الطريقة: {o.method_label ?? "—"}</span>
              <span className="nowrap">التاريخ: {fmtDateTime(o.created_at)}</span>
              <span className="nowrap">الموبايل: <span className="mono">{o.phone}</span></span>
            </div>
            {o.student_note ? <p className="small">ملاحظة الطالب: {o.student_note}</p> : null}
            {o.proof_asset ? (
              <a href={`/api/files/${o.proof_asset}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ alignSelf: "start" }}>
                عرض إثبات التحويل {o.tx_ref ? `(${o.tx_ref})` : ""}
              </a>
            ) : <p className="xs muted">لا يوجد إثبات مرفوع بعد.</p>}
            {blockFor.get(o.id) ? (
              <Alert tone="warn">
                {blockFor.get(o.id)}{" "}
                <Link href="/app/teacher/plan" className="strong" style={{ textDecoration: "underline" }}>اطلب خطة أكبر من «خطتي»</Link>
              </Alert>
            ) : null}
            <div className="row gap-8 wrap">
              {blockFor.get(o.id) ? (
                <button type="button" className="btn btn-outline btn-sm" disabled>الحد مكتمل — التفعيل مقفول</button>
              ) : (
              <form action={reviewOrderAction} className="row gap-6">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="decision" value="confirm" />
                <SubmitButton className="btn btn-primary btn-sm" confirm="تأكيد وصول المبلغ وتفعيل الاشتراك؟">تأكيد وتفعيل</SubmitButton>
              </form>
              )}
              <form action={reviewOrderAction} className="row gap-6">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="decision" value="reject" />
                <input className="input" name="reason" placeholder="سبب الرفض" style={{ minWidth: 200 }} />
                <SubmitButton className="btn btn-outline btn-sm">رفض</SubmitButton>
              </form>
            </div>
          </div>
        ))}
      </section>

      {history.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h3>سجل الطلبات</h3></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الطالب</th><th>الكورس</th><th>المبلغ</th><th>الحالة</th><th>المراجعة</th></tr></thead>
              <tbody>
                {history.map((o) => (
                  <tr key={o.id}>
                    <td>{o.full_name}</td>
                    <td className="small muted">{o.course_title}</td>
                    <td>{money(o.amount_cents)}</td>
                    <td><StatusBadge value={o.status} /></td>
                    <td className="xs muted">{o.reviewed_at ? fmtDateTime(o.reviewed_at) : o.status === "confirmed" ? "اتأكد" : o.status === "rejected" ? "مرفوض" : "مستني المراجعة"}</td>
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
