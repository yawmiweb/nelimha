import Link from "next/link";
import { kashida } from "@/lib/kashida";
import { GraduationCap, Users, Presentation, Briefcase } from "@/components/icons";

export const metadata = { title: "إنشاء حساب | نِلِمّها" };

const ROLES = [
  { key: "student", title: "طالب", desc: "ثانوي عام أو أزهر أو بكالوريا. اشترك، ذاكر، حل الواجبات وشوف نتيجتك.", icon: GraduationCap },
  { key: "teacher", title: "مدرس", desc: "أنشئ كورسات، ارفع واجبات PDF، صحح، وتابع طلابك. الحساب يحتاج اعتماد.", icon: Presentation },
  { key: "parent", title: "ولي أمر", desc: "تابع نتائج أبنائك، الواجبات المتأخرة والتقارير، بدون رؤية بيانات أي طالب آخر.", icon: Users },
  { key: "freelancer", title: "فريلانسر", desc: "سيتاح التسجيل عند اكتمال مساحة الفريلانسر في المنصة.", icon: Briefcase, soon: true },
];

export default function SignupChooser() {
  return (
    <div style={{ width: "100%", maxWidth: 900 }}>
      <h1 style={{ fontSize: "1.6rem" }}>{kashida("أنشئ حسابك في نلمها")}</h1>
      <p className="muted" style={{ marginTop: 6, marginBottom: 20 }}>{kashida("اختار نوع الحساب. كل حساب له رحلته ومراجعته.")}</p>
      <div className="grid-2">
        {ROLES.map((r) => {
          const Icon = r.icon;
          const soon = Boolean((r as { soon?: boolean }).soon);
          const inner = (
            <>
              <div className="feature-icon"><Icon size={20} /></div>
              <h3>{kashida(r.title)}</h3>
              <p className="small muted" style={{ marginTop: 4 }}>{r.desc}</p>
              <span className="small strong" style={{ color: soon ? "var(--ink-3)" : "var(--primary)", display: "inline-block", marginTop: 10 }}>
                {kashida(soon ? "قريبًا" : "ابدأ")}
              </span>
            </>
          );
          if (soon) {
            return (
              <div key={r.key} className="card card-pad" style={{ display: "block", opacity: .72 }} aria-disabled="true">
                {inner}
              </div>
            );
          }
          return (
            <Link key={r.key} href={`/signup/${r.key}`} className="card card-pad hoverable" style={{ display: "block" }}>
              {inner}
            </Link>
          );
        })}
      </div>
      <p className="small muted" style={{ marginTop: 18 }}>لديك حساب؟ <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>تسجيل الدخول</Link></p>
    </div>
  );
}
