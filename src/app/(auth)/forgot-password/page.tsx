import Link from "next/link";
import { readAuthFlash } from "@/lib/auth-flash";
import { forgotPasswordAction } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { FieldValidation } from "@/components/FieldValidation";
import { kashida, justify } from "@/lib/kashida";

export const metadata = { title: "استعادة كلمة المرور | نِلِمّها" };

function parseErrs(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const sp = await searchParams;
  const flash = await readAuthFlash();
  const errs = flash.errs ?? {};
  const sent = Boolean(sp.sent);

  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 480, padding: 26 }}>
      <h1 style={{ fontSize: "1.35rem" }}>{kashida("استعادة كلمة المرور")}</h1>
      {sent ? (
        <>
          <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
            {justify("لو البيانات دي مرتبطة بحساب عندنا، طلب الاستعادة اتسجل وفريق الدعم هيتواصل معاك على رقم حسابك. مش بنقول إذا كان الحساب موجود ولا لأ، لحماية خصوصية الحسابات.")}
          </p>
          <div className="soft-panel" style={{ marginTop: 14 }}>
            <p className="small" style={{ marginTop: 4 }}>
              {kashida("رابط الاستعادة على البريد الإلكتروني لسه مش متاح في النسخة الحالية، فالطلب بيتم عن طريق الدعم.")}
            </p>
          </div>
          <div className="row gap-8 wrap" style={{ marginTop: 18 }}>
            <Link href="/login" className="btn btn-primary btn-sm">{kashida("رجوع لتسجيل الدخول")}</Link>
            <Link href="/help" className="btn btn-outline btn-sm">{kashida("مركز المساعدة")}</Link>
          </div>
        </>
      ) : (
        <>
          <p className="small muted" style={{ marginTop: 8, marginBottom: 16, lineHeight: 1.9 }}>
            {justify("اكتب رقم الموبايل أو البريد الإلكتروني اللي على حسابك، وهنراجع الطلب ونساعدك تدخل تاني.")}
          </p>
          <form action={forgotPasswordAction} className="form-grid-1" data-validate noValidate>
            <FieldValidation initialErrors={errs} clearFlash />
            <label className="field">
              <span className="label">{kashida("رقم الهاتف أو البريد الإلكتروني")}</span>
              <input className="input" name="identifier" placeholder="رقم الموبايل أو البريد" required autoComplete="username" />
              <span className="field-hint">{kashida("نفس الرقم أو البريد اللي بتدخل بيه.")}</span>
            </label>
            <SubmitButton className="btn btn-primary btn-lg btn-block" pendingText="بيتبعت…">{kashida("إرسال طلب الاستعادة")}</SubmitButton>
          </form>
          <p className="small muted" style={{ marginTop: 14 }}>
            <Link href="/login">{kashida("رجوع لتسجيل الدخول")}</Link>
          </p>
        </>
      )}
    </div>
  );
}
