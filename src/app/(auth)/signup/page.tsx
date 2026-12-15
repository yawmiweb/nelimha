import Link from "next/link";
import { GraduationCap, Users, Presentation, School } from "lucide-react";

export const metadata = { title: "إنشاء حساب | نِلِمّها" };

const ROLES = [
  { key: "student", title: "طالب", desc: "ثانوي عام أو أزهر أو بكالوريا. اشترك، ذاكر، حل الواجبات وشوف نتيجتك.", icon: GraduationCap },
  { key: "parent", title: "ولي أمر", desc: "تابع نتائج أبنائك، الواجبات المتأخرة والتقارير، بدون رؤية بيانات أي طالب آخر.", icon: Users },
  { key: "teacher", title: "مدرس", desc: "أنشئ كورسات، ارفع واجبات PDF، صحح، وتابع طلابك. الحساب يحتاج اعتماد.", icon: Presentation },
  { key: "academy", title: "أكاديمية", desc: "فروع، مدرسون، كورسات واشتراكات في مكان واحد. الحساب يحتاج اعتماد.", icon: School },
];

export default function SignupChooser() {
  return (
    <div style={{ width: "100%", maxWidth: 900 }}>
      <h1 style={{ fontSize: "1.6rem" }}>أنشئ حسابك في نِلِمّها</h1>
      <p className="muted" style={{ marginTop: 6, marginBottom: 20 }}>اختار نوع الحساب. كل حساب له رحلته ومراجعته.</p>
      <div className="grid-2">
        {ROLES.map((r) => {
          const Icon = r.icon;
          return (
            <Link key={r.key} href={`/signup/${r.key}`} className="card card-pad hoverable" style={{ display: "block" }}>
              <div className="feature-icon"><Icon size={20} /></div>
              <h3>{r.title}</h3>
              <p className="small muted" style={{ marginTop: 4 }}>{r.desc}</p>
              <span className="small strong" style={{ color: "var(--primary)", display: "inline-block", marginTop: 10 }}>ابدأ ←</span>
            </Link>
          );
        })}
      </div>
      <p className="small muted" style={{ marginTop: 18 }}>لديك حساب؟ <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>تسجيل الدخول</Link></p>
    </div>
  );
}
