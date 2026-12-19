import { demoLoginAction } from "@/app/(auth)/actions";
import { SubmitButton } from "./SubmitButton";

const ACCOUNTS: [string, string, string][] = [
  ["student", "طالــب", "يوسف حمدي"],
  ["teacher", "مدـرس", "أ. محمود الشريف"],
  ["teacherbio", "مدـرس (أحياء)", "أ. كريم مصطفى"],
  ["parent", "ولي أمـر", "سامي حمدي"],
  ["admin", "إدارة", "مراجعة واعتماد"],
  ["team", "فريق مدرس", "أ. أحمد فؤاد"],
  ["support", "دعــم", "فريق دعم نِلِمّها"],
  ["adminteam", "فريق الإدارة", "سارة متابعة"],
  ["freelancer", "فريلانسر (جرافيك وفيديو)", "نور الشريف"],
  ["freelancer2", "فريلانسر (ملازم وطباعة)", "منى عبد الرحمن"],
];

export function DemoLogin() {
  return (
    <div className="card auth-demo">
      <div className="auth-demo-head">
        <h2>حسابات تجريبية</h2>
        <span className="xs muted">اكتب كلمة مرور الحساب التجريبي الأول</span>
      </div>
      <div className="auth-demo-rows">
        {ACCOUNTS.map(([role, label, hint]) => (
          <form key={role} action={demoLoginAction} className="auth-demo-form">
            <input type="hidden" name="role" value={role} />
            <span className="auth-demo-main">
              <span className="auth-demo-role">{label}</span>
              <span className="auth-demo-name">{hint}</span>
            </span>
            <input
              className="input auth-demo-pass"
              name="password"
              type="password"
              placeholder="كلمة المرور"
              autoComplete="off"
              dir="ltr"
              required
            />
            <SubmitButton className="auth-demo-go-btn" pendingText="…">دخول</SubmitButton>
          </form>
        ))}
      </div>
      <p className="xs muted auth-demo-foot">حسابات تعليمية تجريبية فقط، لا بيانات أشخاص حقيقيين.</p>
    </div>
  );
}
