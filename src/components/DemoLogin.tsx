import { demoLoginAction } from "@/app/(auth)/actions";
import { SubmitButton } from "./SubmitButton";

const ACCOUNTS: [string, string, string][] = [
  ["student", "طالب", "يوسف حمدي"],
  ["teacher", "مدرس", "أ. محمود الشريف"],
  ["parent", "ولي أمر", "سامي حمدي"],
  ["admin", "إدارة", "مراجعة واعتماد"],
  ["academy", "أكاديمية", "أكاديمية النخبة"],
  ["team", "فريق مدرس", "أ. أحمد فؤاد"],
];

export function DemoLogin() {
  return (
    <div className="card card-pad" style={{ padding: 22, background: "linear-gradient(160deg,#2a1b4d,#1c1130)", color: "#e9e2ff", border: 0 }}>
      <h2 style={{ fontSize: "1.05rem", color: "#fff" }}>حسابات تجريبية</h2>
      <p className="small" style={{ color: "#9dbdb2", marginTop: 4, marginBottom: 14 }}>
        ادخل مباشرة بأي دور. كلمة المرور للجميع: <span className="mono" style={{ color: "#fff" }}>Nelimha!2026</span>
      </p>
      <div className="stack gap-8">
        {ACCOUNTS.map(([role, label, hint]) => (
          <form key={role} action={demoLoginAction}>
            <input type="hidden" name="role" value={role} />
            <SubmitButton className="btn btn-outline btn-sm btn-block" pendingText="جارٍ الدخول…">
              <span style={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 10 }}>
                <span className="strong">{label}</span>
                <span className="xs" style={{ color: "var(--muted)" }}>{hint}</span>
              </span>
            </SubmitButton>
          </form>
        ))}
      </div>
      <p className="xs" style={{ color: "#7fa79b", marginTop: 14 }}>حسابات تعليمية تجريبية فقط — لا بيانات أشخاص حقيقيين.</p>
    </div>
  );
}
