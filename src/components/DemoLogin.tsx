import { demoLoginAction } from "@/app/(auth)/actions";
import { SubmitButton } from "./SubmitButton";

const ACCOUNTS: [string, string, string][] = [
  ["student", "طالــب", "يوسف حمدي"],
  ["teacher", "مـدرس", "أ. محمود الشريف"],
  ["parent", "ولي أمـر", "سامي حمدي"],
  ["admin", "إدارة", "مراجعة واعتماد"],
  ["team", "فريق مدرس", "أ. أحمد فؤاد"],
];

export function DemoLogin() {
  return (
    <div className="card auth-demo">
      <div className="auth-demo-head">
        <h2>حسابات تجريبية</h2>
        <span className="xs muted">كلمة المرور للجميع: <span className="mono">Nelimha!2026</span></span>
      </div>
      <div className="auth-demo-rows">
        {ACCOUNTS.map(([role, label, hint]) => (
          <form key={role} action={demoLoginAction}>
            <input type="hidden" name="role" value={role} />
            <SubmitButton className="auth-demo-row" pendingText="جارٍ الدخول…">
              <span className="auth-demo-main">
                <span className="auth-demo-role">{label}</span>
                <span className="auth-demo-name">{hint}</span>
              </span>
              <span className="auth-demo-go">دخول</span>
            </SubmitButton>
          </form>
        ))}
      </div>
      <p className="xs muted auth-demo-foot">حسابات تعليمية تجريبية فقط — لا بيانات أشخاص حقيقيين.</p>
    </div>
  );
}
