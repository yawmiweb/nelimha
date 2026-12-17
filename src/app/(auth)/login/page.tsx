import Link from "next/link";
import { loginAction } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui";
import { DemoLogin } from "@/components/DemoLogin";
import { PasswordField } from "@/components/PasswordField";
import { kashida } from "@/lib/kashida";
import { FieldValidation } from "@/components/FieldValidation";
import { DEMO_ACCOUNTS_ENABLED } from "@/lib/flags";

export const metadata = { title: "تسجيل الدخول | نِلِمّها" };

function parseErrs(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; errs?: string; id?: string }> }) {
  const sp = await searchParams;
  const errs = parseErrs(sp.errs);
  return (
    <div style={{ width: "100%", maxWidth: 880, minWidth: 0, display: "grid", gap: 18, gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))" }}>
      <div className="card card-pad" style={{ padding: 26, minWidth: 0 }}>
        <h1 style={{ fontSize: "1.5rem" }}>{kashida("مرحبًا بعودتك")}</h1>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>{kashida("سجّل دخولك لمتابعة رحلتك التعليمية")}</p>
        {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
        <form action={loginAction} className="form-grid-1" data-validate noValidate>
          <FieldValidation initialErrors={errs} />
          <input type="hidden" name="next" value={sp.next ?? ""} />
          <label className="field">
            <span className="label">{kashida("رقم الهاتف أو البريد الإلكتروني")}</span>
            <input
              className="input"
              name="identifier"
              placeholder="رقم الموبايل"
              defaultValue={sp.id ?? ""}
              required
              autoComplete="username"
              inputMode="text"
            />
            <span className="field-hint">{kashida("تقدر تدخل ببريدك الإلكتروني بدل رقم الموبايل.")}</span>
          </label>
          <PasswordField />
          <p className="small" style={{ marginTop: -6 }}>
            <Link href="/forgot-password">{kashida("نسيت كلمة المرور؟")}</Link>
          </p>
          <SubmitButton className="btn btn-primary btn-lg btn-block" pendingText="بيدخل…">{kashida("تسجيل الدخول")}</SubmitButton>
        </form>
        <p className="small muted" style={{ marginTop: 14 }}>
          {kashida("ليس لديك حساب؟")} <Link href="/signup" style={{ color: "var(--primary)", fontWeight: 700 }}>{kashida("أنشئ حسابًا")}</Link>
        </p>
      </div>
      {DEMO_ACCOUNTS_ENABLED ? <DemoLogin /> : null}
    </div>
  );
}
