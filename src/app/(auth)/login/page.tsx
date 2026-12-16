import Link from "next/link";
import { loginAction } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui";
import { DemoLogin } from "@/components/DemoLogin";

export const metadata = { title: "تسجيل الدخول | نِلِمّها" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  return (
    <div style={{ width: "100%", maxWidth: 880, minWidth: 0, display: "grid", gap: 18, gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))" }}>
      <div className="card card-pad" style={{ padding: 26, minWidth: 0 }}>
        <h1 style={{ fontSize: "1.5rem" }}>تسجيل الدخول</h1>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>ادخل برقم الهاتف أو البريد الإلكتروني.</p>
        {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
        <form action={loginAction} className="form-grid-1">
          <input type="hidden" name="next" value={sp.next ?? ""} />
          <label className="field">
            <span className="label">رقم الهاتف أو البريد</span>
            <input className="input" name="identifier" placeholder="01000000001" required autoComplete="username" />
          </label>
          <label className="field">
            <span className="label">كلمة المرور</span>
            <input className="input" type="password" name="password" required autoComplete="current-password" />
          </label>
          <SubmitButton className="btn btn-primary btn-lg btn-block">دخول</SubmitButton>
        </form>
        <p className="small muted" style={{ marginTop: 14 }}>
          ليس لديك حساب؟ <Link href="/signup" style={{ color: "var(--primary)", fontWeight: 700 }}>أنشئ حسابًا</Link>
        </p>
      </div>
      <DemoLogin />
    </div>
  );
}
