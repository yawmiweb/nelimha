import Link from "next/link";
import { ArrowLeft, BookOpen, CheckCircle2, ClipboardCheck, Eye, FileText, ShieldCheck, Smartphone, Users } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { TestModeBanner } from "@/components/TestModeBanner";
import { CourseCard } from "@/components/CourseCard";
import { publishedCourses } from "@/lib/catalog";
import { all } from "@/lib/db";

export default async function Home() {
  const courses = publishedCourses().slice(0, 3);
  const teachers = all<any>(`SELECT tp.*, u.id AS user_id FROM teacher_profiles tp JOIN users u ON u.id = tp.user_id WHERE tp.status = 'approved' LIMIT 3`);
  return (
    <>
      <TestModeBanner />
      <PublicHeader />
      <section className="hero">
        <div className="container" style={{ display: "grid", gap: 28, gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))", alignItems: "center" }}>
          <div>
            <span className="pill"><CheckCircle2 size={14} color="#8859FF" /> للثانوية العامة والأزهر والبكالوريا</span>
            <h1 style={{ marginTop: 14 }}>كل اللي يخص مذاكرتك في مكان واحد</h1>
            <p className="hero-lead">
              كورسات منظمة، محاضرات وفيديوهات بفصول، واجبات وامتحانات مصورة من PDF بتتصحح فورًا،
              ونتيجة وتحليل لكل سؤال — وولي أمرك يشوف تقدمك من غير ما يزنّ عليك.
            </p>
            <div className="row gap-8 wrap" style={{ marginTop: 22 }}>
              <Link href="/signup/student" className="btn btn-primary btn-lg">ابدأ كطالب</Link>
              <Link href="/courses" className="btn btn-outline btn-lg">شوف الكورسات</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>
              عندك حساب؟ <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>دخول</Link> — وفيه حسابات تجريبية لكل دور جاهزة.
            </p>
          </div>
          <div className="hero-art">
            <div style={{ background: "linear-gradient(160deg,#2a1b4d,#1c1130)", padding: 14, color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="row gap-6 strong"><BookOpen size={16} /> واجب المحاضرة الأولى</span>
              <span className="badge badge-warn">٧ / ١٠</span>
            </div>
            <div style={{ padding: 16, background: "#fff" }}>
              <div className="row between small muted" style={{ marginBottom: 8 }}>
                <span>السؤال ٣ من ١٠</span><span>الوقت: 18:42</span>
              </div>
              <div className="row gap-6 wrap" style={{ marginBottom: 12 }}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i} className={`q-chip ${i === 2 ? "current" : i < 3 ? "answered" : ""}`} style={{ width: 30, height: 30, borderRadius: 9, fontSize: ".75rem" }}>{i + 1}</span>
                ))}
              </div>
              <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 12, background: "#fafafa", textAlign: "center" }}>
                <div className="small strong" style={{ marginBottom: 6 }}>مشتقة الدالة sin x هي</div>
                <div className="xs muted">صفحة ٣ من ملف الواجب — كبّر بإصبعين</div>
              </div>
              <div className="stack gap-6" style={{ marginTop: 12 }}>
                {["cos x", "−cos x", "sin x", "−sin x"].map((o, i) => (
                  <div key={o} className={`option-btn ${i === 0 ? "selected" : ""}`} style={{ padding: "10px 12px", minHeight: 44 }}>
                    <span className="option-key" style={{ width: 28, height: 28, flexBasis: 28, fontSize: ".8rem" }}>{["أ", "ب", "ج", "د"][i]}</span>
                    <span className="small">{o}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-title">
            <div>
              <h2>إزاي نِلِمّها بتشتغل</h2>
              <p className="muted small">رحلة واحدة واضحة من أول ما تفتح الكورس لحد ما تشوف تحليل إجاباتك.</p>
            </div>
          </div>
          <div className="grid-3">
            {[
              ["اختار مدرسك وكورسك", "فلتر بالنظام والصف والمادة والسعر، وشوف صفحة المدرس قبل ما تشترك.", Users],
              ["ذاكر بترتيب المحاضرات", "فيديو بفصول زمنية، ملازم PDF، وشروط فتح بتحمي ترتيب المذاكرة.", BookOpen],
              ["حل وسلّم وشوف نتيجتك", "واجب مصوّر من PDF، حفظ تلقائي، تصحيح فوري، وتحليل لكل سؤال.", ClipboardCheck],
            ].map(([title, desc, Icon]: any) => (
              <div className="feature" key={title}>
                <div className="feature-icon"><Icon size={20} /></div>
                <h3>{title}</h3>
                <p className="small muted" style={{ marginTop: 4 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: "#fff", borderBlock: "1px solid var(--line)" }}>
        <div className="container">
          <div className="section-title"><h2>مبني على اللي بيهم فعلاً</h2></div>
          <div className="grid-3">
            {[
              ["امتحانات من PDF مصور", "ارفع ملف ١٠ صفحات ← ١٠ أسئلة مرتبطة بصورها. دمج، تقسيم، ترتيب، ومفتاح إجابة إجباري قبل النشر.", FileText],
              ["تكبير صورة السؤال", "زووم وتحريك وملء شاشة بإصبعين، شريط أرقام للتنقل، وحفظ تلقائي لكل إجابة.", Eye],
              ["تصحيح ونتيجة وتحليل", "تصحيح آلي للأسئلة الموضوعية، تحليل لكل سؤال، ونسخة ثابتة من التقييم لكل محاولة.", ClipboardCheck],
              ["ولي أمر مطمّن", "يشوف نتائج أبنائه المرتبطين فقط، وتقارير واضحة، وإشعارات بالنتائج والتأخير.", ShieldCheck],
              ["شغال على الموبايل", "واجهة عربية RTL من الأول، تعمل على الهاتف والتابلت والكمبيوتر بدون تطبيق.", Smartphone],
              ["دعم منفصل", "دعم نِلِمّها للحساب والتطبيق، ودعم مستقل لكل مدرس أو أكاديمية للأسئلة العلمية.", Users],
            ].map(([title, desc, Icon]: any) => (
              <div className="feature" key={title}>
                <div className="feature-icon"><Icon size={20} /></div>
                <h3 style={{ fontSize: "1rem" }}>{title}</h3>
                <p className="small muted" style={{ marginTop: 4 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {courses.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-title">
              <div>
                <h2>كورسات مفتوحة الآن</h2>
                <p className="muted small">كل كورس له صفحة مدرس، ومحتوى منظم، وتقييمات.</p>
              </div>
              <Link href="/courses" className="btn btn-outline btn-sm">كل الكورسات <ArrowLeft size={15} /></Link>
            </div>
            <div className="grid-cards">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          </div>
        </section>
      )}

      {teachers.length > 0 && (
        <section className="section" style={{ background: "#fff", borderBlock: "1px solid var(--line)" }}>
          <div className="container">
            <div className="section-title"><h2>مدرسون معتمدون</h2></div>
            <div className="grid-3">
              {teachers.map((t) => (
                <Link key={t.user_id} href={`/teachers/${t.user_id}`} className="feature hoverable" style={{ display: "block" }}>
                  <div className="row gap-12">
                    <span className="avatar avatar-lg">{t.display_name.split(" ").slice(-2).map((w: string) => w[0]).join("")}</span>
                    <div>
                      <div className="strong">{t.display_name}</div>
                      <div className="xs muted">{t.headline}</div>
                      <span className="badge badge-success" style={{ marginTop: 6 }}>مدرس معتمد</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="card card-pad" style={{ background: "linear-gradient(160deg,#2a1b4d,#1c1130)", color: "#efe9ff", padding: 30, border: 0 }}>
            <h2 style={{ color: "#fff" }}>جرّبها الآن بحساب تجريبي</h2>
            <p style={{ color: "#a9c9bf", marginTop: 6 }}>حسابات جاهزة لكل دور: طالب، مدرس، ولي أمر، أكاديمية، فريق مدرس، وإدارة.</p>
            <div className="row gap-8 wrap" style={{ marginTop: 16 }}>
              <Link href="/login" className="btn btn-accent btn-lg">ادخل بحساب تجريبي</Link>
              <Link href="/signup" className="btn btn-outline btn-lg" style={{ background: "transparent", color: "#e8f5f1", borderColor: "#2b4d44" }}>أنشئ حسابك</Link>
            </div>
          </div>
        </div>
      </section>
      <PublicFooter />
    </>
  );
}
