import Link from "next/link";
import { requestOtpAction, verifyOtpAction } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui";
import { OTP_SANDBOX, SANDBOX_OTP_CODE } from "@/lib/auth";

export const metadata = { title: "تأكيد رقم الهاتف | نِلِمّها" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ phone?: string; next?: string; error?: string; sent?: string; new?: string }> }) {
  const sp = await searchParams;
  const phone = sp.phone ?? "";
  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 460, padding: 26 }}>
      <h1 style={{ fontSize: "1.4rem" }}>تأكيد رقم الهاتف</h1>
      <p className="muted small" style={{ marginTop: 6, marginBottom: 16 }}>
        {sp.new ? "تم إنشاء حسابك. " : ""}أدخل الرمز المُرسل إلى <span className="strong mono">{phone || "رقمك"}</span> لتأكيد الحساب.
      </p>
      {sp.sent ? <div style={{ marginBottom: 12 }}><Alert tone="success">تم إرسال رمز التأكيد.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 12 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {OTP_SANDBOX ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">
            <span style={{ display: "block" }}>وضع تجريبي: مفيش مزود رسائل متصل، فالرمز مش بيتبعت على الموبايل.</span>
            <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
              <span>رمز الدخول للتجربة:</span>
              <span
                className="mono strong"
                dir="ltr"
                style={{
                  background: "#fff",
                  border: "1px solid rgba(124,45,18,.25)",
                  borderRadius: 8,
                  padding: "2px 10px",
                  letterSpacing: 3,
                  fontSize: "1.05rem",
                }}
              >
                {SANDBOX_OTP_CODE}
              </span>
            </span>
            <span style={{ display: "block", marginTop: 8 }}>ولما يتوصل مزود رسائل حقيقي، الوضع ده يتلغي لوحده.</span>
          </Alert>
        </div>
      ) : null}
      <form action={verifyOtpAction} className="form-grid-1">
        <input type="hidden" name="phone" value={phone} />
        <input type="hidden" name="next" value={sp.next ?? "/app"} />
        <label className="field">
          <span className="label">رمز التأكيد</span>
          <input className="input mono" name="code" inputMode="numeric" maxLength={6} required placeholder="______" style={{ letterSpacing: 8, textAlign: "center", fontSize: "1.2rem" }} />
        </label>
        <SubmitButton className="btn btn-primary btn-lg btn-block">تأكيد الرقم</SubmitButton>
      </form>
      <form action={requestOtpAction} style={{ marginTop: 10 }}>
        <input type="hidden" name="phone" value={phone} />
        <input type="hidden" name="next" value={sp.next ?? "/app"} />
        <SubmitButton className="btn btn-ghost btn-sm btn-block">إعادة إرسال الرمز</SubmitButton>
      </form>
      <p className="small muted center-text" style={{ marginTop: 12 }}><Link href="/login">رجوع لتسجيل الدخول</Link></p>
    </div>
  );
}
