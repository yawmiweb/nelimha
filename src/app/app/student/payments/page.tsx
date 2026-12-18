import Link from "next/link";
import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { PAYMENT_MODES, paymentMode } from "@/lib/storage";
import { all } from "@/lib/db";
import { balanceOf } from "@/lib/wallet";
import { Price } from "@/components/ui";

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
  const teachers = all<any>(
    `SELECT DISTINCT tpm.teacher_user_id, u.full_name
       FROM teacher_payment_methods tpm JOIN users u ON u.id = tpm.teacher_user_id
      WHERE tpm.is_active = 1 ORDER BY u.full_name LIMIT 6`
  );

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <PageHead title="الدفع" sub="من هنا بتدفع تمن الكورسات — الطريقة بتتحدد من المنصة" />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">طريقة الدفع الحالية</span>
          <span className="badge badge-brand">{current.label}</span>
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>{current.hint}</p>
      </div>

      <div className="stack gap-12">
        {mode !== "teacher" ? (
          <div className="card card-pad">
            <div className="row between wrap gap-8">
              <span className="strong">الدفع للمنصة</span>
              <span className="badge">رصيد المحفظة: <Price cents={balance} /></span>
            </div>
            <p className="small muted" style={{ marginTop: 6 }}>
              بتشحن محفظتك في المنصة، والكورس بيفتح أول ما الرصيد يكفي. التحصيل الفعلي للمنصة لسه مش متشغّل — الصفحة دي مكانه.
            </p>
            <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
              <Link href="/app/student/wallet" className="btn btn-primary btn-sm">اشحن المحفظة</Link>
              <Link href="/app/student/wallet" className="btn btn-outline btn-sm">طلباتي واشتراكاتي</Link>
            </div>
          </div>
        ) : null}

        {mode !== "platform" ? (
          <div className="card card-pad">
            <span className="strong">الدفع للمدرس مباشرة</span>
            <p className="small muted" style={{ marginTop: 6 }}>
              بتدفع على وسيلة الدفع اللي المدرس حاططها، وبترفع صورة التحويل، والمدرس هو اللي يفتح الكورس بعد المراجعة.
            </p>
            <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
              {teachers.length === 0 ? <span className="xs muted">مفيش مدرسين ضافوا وسيلة دفع لسه.</span> : teachers.map((t) => (
                <span key={t.teacher_user_id} className="badge">{t.full_name}</span>
              ))}
            </div>
            <p className="xs muted" style={{ marginTop: 8 }}>
              اختار الكورس من <Link href="/app/student/search">البحث</Link> أو <Link href="/courses">الكورسات</Link>، وصفحة الاشتراك هتوريك وسائل المدرس وترفع التحويل.
            </p>
          </div>
        ) : null}

        {mode === "mixed" ? (
          <div className="card card-pad">
            <span className="strong">مزيج</span>
            <p className="small muted" style={{ marginTop: 6 }}>
              جزء للمنصة وجزء للمدرس — التقسيم بيتحدد قبل التشغيل، والصفحة دي جاهزة تستقبل الاتنين.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
