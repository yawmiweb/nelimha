import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, Money, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { getCourseRow, isEnrolled, requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { balanceOf } from "@/lib/wallet";
import { poundsText } from "@/lib/format";
import { buyWithWalletAction } from "../../wallet/actions";
import { createOrderAction } from "../../actions";
import { Copyable } from "@/components/Copyable";

export default async function SubscribePage({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ error?: string }> }) {
  const { courseId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/subscribe/${courseId}`);
  const course = getCourseRow(courseId);
  if (!course || course.status !== "published") notFound();
  if (isEnrolled(user.id, courseId)) redirect(`/app/student/courses/${courseId}`);
  const methods = all<any>(`SELECT * FROM teacher_payment_methods WHERE teacher_user_id = ? AND is_active = 1`, course.teacher_user_id);
  const balance = balanceOf(user.id);
  const price = course.pricing_type === "free" ? 0 : Number(course.price_cents ?? 0);

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead title="الاشتراك في الكورس" sub={course.title} actions={<Link href={`/courses/${course.id}`} className="btn btn-outline btn-sm">صفحة الكورس</Link>} />
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="card card-pad stack gap-12" style={{ marginBottom: 14 }}>
        <div className="row between"><span className="muted small">رصيدك في المحفظة</span><strong><Price cents={balance} /></strong></div>
        {balance >= price ? (
          <form action={buyWithWalletAction}>
            <input type="hidden" name="courseId" value={course.id} />
            <SubmitButton className="btn btn-primary btn-lg" pendingText="بيتم الشراء…">اشتري من المحفظة وافتح الكورس</SubmitButton>
          </form>
        ) : (
          <div className="stack gap-8">
            <Alert tone="info">محتاج {poundsText(Math.max(0, (price - balance) / 100))} كمان في المحفظة عشان تشتري على طول.</Alert>
            <Link href="/app/student/wallet" className="btn btn-primary">اشحن المحفظة</Link>
          </div>
        )}
        <div className="xs muted">الشراء من المحفظة بيفتح الكورس فورًا. أو حوّل للمدرس مباشرة من تحت.</div>
      </div>
      <div className="grid-kpi" style={{ marginBottom: 2 }}>
        <div className="stat-tile"><div className="st-top"><span className="st-ico">1</span></div><div className="st-label" style={{ marginTop: 6 }}>حوّل المبلغ</div><div className="xs muted">فودافون كاش على رقم المحفظة، أو كود فوري من أقرب مركز، أو أي طريقة أضافها المدرس.</div></div>
        <div className="stat-tile"><div className="st-top"><span className="st-ico">2</span></div><div className="st-label" style={{ marginTop: 6 }}>ارفع صورة التحويل</div><div className="xs muted">صورة التحويل: صورة من رسالة التأكيد أو إيصال فوري، عشان المدرس يتأكد بسرعة.</div></div>
        <div className="stat-tile"><div className="st-top"><span className="st-ico">3</span></div><div className="st-label" style={{ marginTop: 6 }}>الكورس يفتح</div><div className="xs muted">لما المدرس يراجع ويأكد، الكورس يظهر في مكتبتك فورًا.</div></div>
      </div>
      <div className="card card-pad stack gap-12">
        <div className="row between">
          <span className="muted small">المبلغ المطلوب</span>
          <Money cents={course.price_cents} free={course.pricing_type === "free"} />
        </div>
        <div className="divider" />
        <form action={createOrderAction} className="form-grid-1">
          <input type="hidden" name="courseId" value={course.id} />
          <fieldset className="field">
            <span className="label">اختار طريقة الدفع</span>
            <div className="stack gap-8">
              {methods.map((m, i) => (
                <label key={m.id} className="soft-panel row gap-8" style={{ cursor: "pointer" }}>
                  <input type="radio" name="methodId" value={m.id} defaultChecked={i === 0} required />
                  <span>
                    <span className="small strong">{m.label}</span>
                    <span className="xs muted" style={{ display: "block" }}>{m.instructions}</span>
                    {m.account_value ? <span style={{ display: "block", marginTop: 4 }}><Copyable value={m.account_value} /></span> : null}
                  </span>
                </label>
              ))}
              {methods.length === 0 ? <Alert tone="warn">المدرس لم يضف طرق دفع بعد. تواصل مع دعم المدرس.</Alert> : null}
            </div>
          </fieldset>
          <label className="field">
            <span className="label">ملاحظة للمدرس (اختياري)</span>
            <textarea className="textarea" name="note" placeholder="مثال: حوّلت من رقم والدي." />
          </label>
          <Alert tone="info">الاشتراك لا يُفعّل بمجرد رفع الصورة. المدرس يراجع التحويل ويؤكد الوصول، وبعدها يظهر الكورس في مكتبتك.</Alert>
          <SubmitButton className="btn btn-primary btn-lg" pendingText="جارٍ إنشاء الطلب…">إنشاء طلب اشتراك</SubmitButton>
        </form>
      </div>
    </div>
  );
}
