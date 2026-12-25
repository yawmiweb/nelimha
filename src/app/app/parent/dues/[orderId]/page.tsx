import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { parentOwnsOrder } from "@/lib/parent-dues";
import { payChildOrderAction } from "../../actions";

export const metadata = { title: "دفع مستحق | نِلِمّها" };

/** دفع مستحق ابن: نفس بيانات التحويل اللي المدرس حطها، ونفس خطوة رفع الإثبات. */
export default async function PayChildDuePage({ params, searchParams }: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ error?: string; uploaded?: string }>;
}) {
  const { orderId } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["parent"], `/app/parent/dues/${orderId}`);
  const order = parentOwnsOrder(user.id, orderId);
  if (!order) notFound();
  const info = get<any>(
    `SELECT o.reference, o.amount_cents, o.status, c.id AS course_id, c.title, pm.label AS method_label,
            pm.account_value, pm.instructions,
            (SELECT full_name FROM users WHERE id = c.teacher_user_id) AS teacher_name
       FROM subscription_orders o JOIN courses c ON c.id = o.course_id
       LEFT JOIN teacher_payment_methods pm ON pm.id = o.payment_method_id
      WHERE o.id = ?`, orderId
  );
  const paid = ["confirmed", "cancelled"].includes(String(info.status));
  return (
    <div className="page stack gap-16">
      <PageHead title="دفع مستحق" sub={`${info.title} · ${info.teacher_name ?? ""}`} actions={<Link href="/app/parent/dues" className="btn btn-outline btn-sm">رجوع</Link>} />
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}
      {sp.uploaded ? <Alert tone="success">وصل الإثبات للمدرس، وهيتأكد منه ويفتح الكورس.</Alert> : null}
      <section className="card card-pad stack gap-10">
        <div className="row between"><span className="muted small">المبلغ</span><strong><Price cents={Number(info.amount_cents ?? 0)} /></strong></div>
        <div className="row between"><span className="muted small">رقم الطلب</span><span className="small mono">{info.reference}</span></div>
        <div className="row between"><span className="muted small">طريقة الدفع</span><span className="small">{info.method_label ?? "حسب اتفاق المدرس"}</span></div>
        {info.account_value ? <div className="row between"><span className="muted small">الحساب</span><span className="small mono">{info.account_value}</span></div> : null}
        {info.instructions ? <p className="small muted">{info.instructions}</p> : null}
      </section>
      {paid ? (
        <Alert tone="info">الطلب ده اتقفل، مفيش حاجة متبقية عليه.</Alert>
      ) : (
        <section className="card card-pad">
          <form action={payChildOrderAction} className="stack gap-12">
            <input type="hidden" name="orderId" value={orderId} />
            <label className="field">
              <span className="label">رقم أو كود المعاملة</span>
              <input className="input mono" name="transactionRef" required placeholder="زي اللي في رسالة التحويل" />
            </label>
            <label className="field">
              <span className="label">صورة إثبات التحويل</span>
              <input className="input" type="file" name="proof" accept="image/*,application/pdf" required />
            </label>
            <SubmitButton className="btn btn-primary">أرسل الإثبات للمدرس</SubmitButton>
          </form>
        </section>
      )}
    </div>
  );
}
