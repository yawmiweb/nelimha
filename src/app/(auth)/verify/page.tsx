import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { reviewState } from "@/lib/review";
import { kashida, justify } from "@/lib/kashida";
import { CONTACT_VERIFICATION_READY, CONTACT_VERIFICATION_PAGE_ENABLED } from "@/lib/flags";

export const metadata = { title: "تأكيد بيانات الاتصال | نِلِمّها" };

/**
 * صفحة تأكيد بيانات الاتصال — الحالة غير المفعّلة.
 *
 * إرسال أكواد OTP غير مفعّل في المشروع حاليًا: مفيش مزود رسائل أو واتساب متصل،
 * ومفيش إنشاء أو تخزين أو تحقق من أي كود. الصفحة دي توضيحية فقط:
 * مفيش حقول إدخال، مفيش إرسال أو إعادة إرسال، مفيش عدّاد، ومفيش أي طلب شبكة.
 * فتح الصفحة لا يغيّر أي حالة على الحساب، وتأكيد وسيلة الاتصال منفصل تمامًا
 * عن مراجعة الحساب: الموافقة مش معناها إن الرقم اتأكد، وعدم التأكيد مش رفض.
 *
 * نقطة التفعيل المستقبلية: CONTACT_VERIFICATION_READY في src/lib/flags.ts.
 * ولو اشتغلت، مش هتتحول لإرسال أكواد غير بعد ربط مزود إرسال حقيقي.
 */
export default async function VerifyPage() {
  const user = await getSessionUser();
  // الصفحة مقفولة للجميع دلوقتي: مفيش مزوّد إرسال، فمفيش سبب حد يشوفها.
  // المسجّل بيرجع لمساحته، والزائر بيروح للدخول. الصفحة نفسها باقية زي ما هي
  // وبتتفتح بمفتاح واحد (CONTACT_VERIFICATION_PAGE=1) يوم ما يبقى فيه مزوّد.
  if (!CONTACT_VERIFICATION_PAGE_ENABLED) redirect(user ? "/app" : "/login");
  if (!user) redirect("/login");

  const state = reviewState(user.id);
  const pending = state.status === "pending" || state.status === "needs_info";

  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 520, padding: 26 }}>
      <div className="row gap-10" style={{ alignItems: "center", marginBottom: 6 }}>
        <span className="soft-panel" style={{ padding: 8, borderRadius: 12, display: "inline-flex" }} aria-hidden>
          <ShieldCheck size={20} />
        </span>
        <span className="badge" style={{ background: "var(--bg-2)", color: "var(--muted)" }}>
          {kashida("غير مفعّل حاليًا")}
        </span>
      </div>

      <h1 style={{ fontSize: "1.35rem" }}>{kashida("تأكيد بيانات الاتصال")}</h1>
      <p className="xs muted" style={{ marginTop: 2 }}>{kashida("التأكيد مش مفعّل لسه، ومش مطلوب منك أي خطوة.")}</p>

      <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
        {justify(
          "هنضيف تأكيد رقم الهاتف ضمن تحديثات نلمها القادمة. الميزة مش مفعّلة حاليًا، ومش مطلوب منك كود أو خطوة إضافية دلوقتي. تقدر تكمل استخدام حسابك حسب حالة مراجعته."
        )}
      </p>

      {pending ? (
        <div className="soft-panel" style={{ marginTop: 14 }}>
          <div className="xs muted">{kashida("حالة الحساب")}</div>
          <p className="small" style={{ marginTop: 4 }}>
            {justify("طلب حسابك قيد المراجعة، والمراجعة بتتم خلال 48 ساعة من تاريخ إنشاء الحساب. ده منفصل تمامًا عن تأكيد رقم الهاتف.")}
          </p>
        </div>
      ) : null}

      {CONTACT_VERIFICATION_READY ? (
        <p className="xs muted" style={{ marginTop: 14 }}>
          {kashida("الميزة مجهّزة للتفعيل، وبانتظار ربط مزوّد إرسال حقيقي.")}
        </p>
      ) : null}

      <div className="row gap-8 wrap" style={{ marginTop: 20 }}>
        <Link href="/app" className="btn btn-outline btn-sm">{kashida("الرجوع لمساحتك")}</Link>
        <Link href="/help" className="btn btn-outline btn-sm">{kashida("كلم الدعم")}</Link>
      </div>
    </div>
  );
}
