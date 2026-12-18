import { FilePick } from "@/components/FilePick";
import { Check } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { getCourseRow, requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { uploadProofAction } from "../../actions";
import { fmtDateTime, money, label } from "@/lib/format";
import { Copyable } from "@/components/Copyable";

const STEPS = ["awaiting_payment", "proof_uploaded", "under_review", "confirmed"];

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; uploaded?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/orders/${id}`);
  const order = get<any>(
    `SELECT o.*, pm.label AS method_label, pm.instructions, pm.account_value, pm.kind AS method_kind
     FROM subscription_orders o LEFT JOIN teacher_payment_methods pm ON pm.id = o.payment_method_id
     WHERE o.id = ? AND o.student_user_id = ?`, id, user.id
  );
  if (!order) notFound();
  const course = getCourseRow(order.course_id);
  const proofs = all<any>(`SELECT * FROM payment_proofs WHERE order_id = ?`, id);
  const stepIndex = STEPS.indexOf(order.status);
  // المرجع اللي في الداتابيز تقني (WALLET-ord_xxx). الطالب بياخد كود قصير مقروء،
  // والمرجع الأصلي بيفضل موجود في التفاصيل لو الإدارة سألت عنه.
  const rawRef = String(order.reference ?? "");
  const shortRef = (rawRef.split("-").pop() ?? rawRef).replace(/^ord_/, "").slice(-6).toUpperCase();
  const methodLabel = order.method_label ?? (rawRef.startsWith("WALLET-") ? "من المحفظة" : "—");

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead title="طلب الاشتراك" sub={course?.title} actions={<Link href="/app/student/courses" className="btn btn-outline btn-sm">كورساتي</Link>} />
      {sp.uploaded ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم رفع الإثبات. طلبك الآن في قائمة مراجعة المدرس.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="card card-pad stack gap-12">
        <div className="row between wrap gap-8">
          <span className="strong">طلب <span dir="ltr">#{shortRef}</span> <Copyable value={shortRef} /></span>
          <StatusBadge value={order.status} />
        </div>
        <div className="row between small"><span className="muted">المبلغ</span><span className="strong">{money(order.amount_cents)}</span></div>
        <div className="row between small"><span className="muted">طريقة الدفع</span><span className="strong">{methodLabel}</span></div>
        {order.account_value ? <div className="row between small"><span className="muted">بيانات التحويل</span><Copyable value={order.account_value} /></div> : null}
        <p className="xs muted">{order.instructions}</p>
        <div className="divider" />
        {/* المسار: اللي عدّ يبان متخطّي (مش أخضر)، والخطوة الحالية هي الوحيدة المعلّمة.
            قبل كده كانت كل الخطوات خضراء، فكانت الصفحة تقول «مؤكد» و«في انتظار الدفع» مع بعض. */}
        <div className="row gap-6 wrap small">
          {STEPS.map((s, i) => {
            const passed = stepIndex > i;
            const current = stepIndex === i;
            return (
              <span key={s} className={`badge ${current ? "badge-info" : ""} ${passed ? "step-passed" : ""}`}>
                {passed ? <Check size={12} aria-hidden /> : null} {label(s)}
              </span>
            );
          })}
          {order.status === "rejected" ? <span className="badge badge-danger">مرفوض: {order.reject_reason}</span> : null}
        </div>
        <p className="xs muted">الخطوة الحالية: <strong>{label(order.status)}</strong></p>
        <p className="xs muted">آخر تحديث: {fmtDateTime(order.updated_at)}</p>
      </div>

      {["awaiting_payment", "proof_uploaded", "under_review"].includes(order.status) ? (
        <div className="card card-pad" style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: "1rem" }}>ارفع إثبات التحويل</h3>
          <form action={uploadProofAction} className="form-grid-1" style={{ marginTop: 10 }}>
            <input type="hidden" name="orderId" value={order.id} />
            <label className="field">
              <span className="label">صورة الإثبات (JPG/PNG/PDF)</span>
              <FilePick name="proof" accept="image/*,application/pdf" label="اختار إثبات التحويل" required />
            </label>
            <label className="field">
              <span className="label">رقم العملية</span>
              <input className="input mono" name="transactionRef" placeholder="مثال: VF-778812" />
            </label>
            <label className="field">
              <span className="label">ملاحظة (اختياري)</span>
              <input className="input" name="note" />
            </label>
            <SubmitButton className="btn btn-primary">إرسال الإثبات للمراجعة</SubmitButton>
          </form>
          <p className="xs muted" style={{ marginTop: 8 }}>رفع الإثبات لا يفعّل الكورس. التفعيل بعد مراجعة المدرس.</p>
        </div>
      ) : null}

      {proofs.length > 0 ? (
        <div className="card card-pad" style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: "1rem" }}>الإثباتات المرفوعة</h3>
          <div className="stack gap-8" style={{ marginTop: 8 }}>
            {proofs.map((p) => (
              <div key={p.id} className="row between gap-8 small">
                <span>رقم العملية: <span className="mono">{p.transaction_ref || "—"}</span></span>
                <a href={`/api/files/${p.asset_id}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">عرض</a>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
