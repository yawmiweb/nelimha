import Link from "next/link";
import { PageHead, Price, Empty } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { PAYMENT_MODES, paymentMode } from "@/lib/storage";
import { all } from "@/lib/db";
import { balanceOf } from "@/lib/wallet";
import { badgeClass, label as statusLabel } from "@/lib/format";

/**
 * مكان الدفع عند الطالب — صفحات وأماكن بس.
 * النمط (منصة / مدرس / مزيج) بيتقرأ من إعدادات المنصة (payment_mode)،
 * ومفيش هنا أي تحصيل ولا خصم ولا تحويل فلوس: كل زرار بيودي على صفحة موجودة أصلًا.
 */
export const metadata = { title: "الدفع | نِلِمّها" };

export default async function StudentPayments() {
  const user = await requireRoles(["student"], "/app/student/payments");
  const mode = paymentMode();
  const current = PAYMENT_MODES.find((m) => m.key === mode) ?? PAYMENT_MODES[1];
  const balance = balanceOf(user.id);
  // الكورسات اللي عليها فلوس: طلبات لسه محتاجة تحويل أو مراجعة.
  const pending = all<any>(
    `SELECT o.id, o.status, o.amount_cents, o.created_at, o.reference, c.id AS course_id, c.title AS course_title,
            u.full_name AS teacher_name
       FROM subscription_orders o
       JOIN courses c ON c.id = o.course_id
       JOIN users u ON u.id = c.teacher_user_id
      WHERE o.student_user_id = ? AND o.status IN ('awaiting_payment','proof_uploaded','under_review')
      ORDER BY o.created_at DESC`, user.id
  );

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <PageHead title="الدفع" sub="من هنا بتدفع تمن الكورسات — الطريقة بتتحدد من المنصة" />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">طريقة الدفع</span>
          <span className="badge badge-brand">{current.label}</span>
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>{current.hint}</p>
        <div className="row gap-8 wrap" style={{ marginTop: 12 }}>
          {mode !== "platform" ? <Link href="/app/student/courses" className="btn btn-primary btn-sm">روح لكورساتي</Link> : null}
          {mode !== "teacher" ? <Link href="/app/student/wallet" className="btn btn-primary btn-sm">اشحن المحفظة</Link> : null}
          {mode === "platform" ? <span className="xs muted">رصيد المحفظة: <Price cents={balance} /></span> : null}
        </div>
      </div>

      <div className="card card-pad">
        <div className="row between wrap gap-8">
          <span className="strong">كورسات مستنية دفع</span>
          <span className="badge">{pending.length ? `${pending.length}` : "مفيش"}</span>
        </div>
        {pending.length === 0 ? (
          <p className="small muted" style={{ marginTop: 8 }}>مفيش كورسات مستنية دفع عليك دلوقتي. أي كورس بتشتريه بيظهر هنا لحد ما يفتح.</p>
        ) : (
          <div className="stack gap-8" style={{ marginTop: 10 }}>
            {pending.map((o) => (
              <div key={o.id} className="row between wrap gap-8 soft-panel" style={{ padding: "10px 12px" }}>
                <span className="small">
                  <span className="strong">{o.course_title}</span>
                  <span className="xs muted"> · المدرس: {o.teacher_name}</span>
                </span>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  <span className="small"><Price cents={Number(o.amount_cents ?? 0)} /></span>
                  <span className={`badge ${badgeClass(o.status)}`}>{statusLabel(o.status)}</span>
                  <Link href={`/app/student/subscribe/${o.course_id}`} className="btn btn-outline btn-sm">كمّل الدفع</Link>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
