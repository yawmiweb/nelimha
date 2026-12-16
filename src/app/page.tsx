import Link from "next/link";
import { ArrowLeft, BookOpen, ClipboardCheck, GraduationCap, Lock, Play, ShieldCheck, Ticket, Wallet, MessageCircle, Layers } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { TestModeBanner } from "@/components/TestModeBanner";
import { CourseCard } from "@/components/CourseCard";
import { publishedCourses } from "@/lib/catalog";

export default async function Home() {
  const courses = publishedCourses().slice(0, 3);

  return (
    <>
      <TestModeBanner />
      <PublicHeader />

      {/* الغلاف: جملة واحدة، وزرّين، ومعاها شكل المحاضرة نفسه */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="pill"><GraduationCap size={14} color="#8859FF" /> للثانوية العامة والأزهر والبكالوريا</span>
            <h1>مذاكرتك كلها في شجرة واحدة واضحة</h1>
            <p className="hero-lead">
              محاضرات مرتّبة، وكل حاجة جواها لها مكانها: الشرح، الملزمة، الواجب، والامتحان.
              بتفتح اللي بعده لما تخلّص، فمش بتتوه، ومش بتتأخر.
            </p>
            <div className="row gap-8 wrap" style={{ marginTop: 22 }}>
              <Link href="/signup/student" className="btn btn-primary btn-lg">ابدأ كطالب</Link>
              <Link href="/signup/teacher" className="btn btn-outline btn-lg">انضم كمدرس</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>
              عندك حساب؟ <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>دخول</Link>
            </p>
          </div>

          <div className="hero-art" aria-hidden>
            <div className="mock-head">
              <span className="mock-title">المحاضرة الأولى</span>
              <span className="mock-meta">٣ عناصر</span>
            </div>
            <div className="mock-rows">
              <div className="mock-row">
                <span className="mock-ico"><Play size={13} /></span>
                <span className="mock-txt"><b>شرح النهايات</b><i>فيديو · ٢١ دقيقة</i></span>
                <span className="mock-act">مشاهدة</span>
              </div>
              <div className="mock-row">
                <span className="mock-ico"><BookOpen size={13} /></span>
                <span className="mock-txt"><b>ملزمة المحاضرة</b><i>ملف PDF · ٨ صفحات</i></span>
                <span className="mock-act">فتح الملف</span>
              </div>
              <div className="mock-row is-locked">
                <span className="mock-ico"><ClipboardCheck size={13} /></span>
                <span className="mock-txt"><b>واجب المحاضرة</b><i><Lock size={10} /> يفتح بعد الشرح</i></span>
                <span className="mock-act" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* الطالب */}
      <section className="section">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">للطالب</span>
              <h2>تعرف إنت فين، وتشوف اللي بعده</h2>
            </div>
          </div>
          <div className="grid-3">
            <div className="feature">
              <div className="feature-icon"><Layers size={19} /></div>
              <h3>شجرة محاضرات مش قايمة</h3>
              <p className="small muted">كل محاضرة مقسّمة لأقسام جواها أقسام، بعمق زي ما المدرس يحب — مش قايمة مسطّحة تتوه فيها.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><ShieldCheck size={19} /></div>
              <h3>قفل بيحمي ترتيبك</h3>
              <p className="small muted">العنصر بيفتح لما اللي قبله يخلص، والقفل قرار المدرس — تقدر تشوف سبب القفل على طول.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><ClipboardCheck size={19} /></div>
              <h3>تقرير محاضرة بمحاضرة</h3>
              <p className="small muted">كل فيديو شوفته، كل واجب سلّمته، وكل امتحان حللته — تقرير تقدر تطبعه وتوريه لأهلك.</p>
            </div>
          </div>
        </div>
      </section>

      {/* المدرس */}
      <section className="section is-plain">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">للمدرس</span>
              <h2>محتواك تحت إيدك، وحسابك واضح</h2>
            </div>
          </div>
          <div className="grid-3">
            <div className="feature">
              <div className="feature-icon"><Layers size={19} /></div>
              <h3>ابني محتواك زي ما تحب</h3>
              <p className="small muted">سمّي الأقسام بأسماءك، رتّبها، وحدّد إيه اللي يفتح بعد إيه — من غير ما تحتاج حد.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><Wallet size={19} /></div>
              <h3>كل جنيه متسجّل</h3>
              <p className="small muted">مبيعاتك، عمولة المنصة، وصافي اللي هيوصلك — كشف واحد وتاريخ تحويلات.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><MessageCircle size={19} /></div>
              <h3>طمّن ولي الأمر</h3>
              <p className="small muted">حملة رسائل جاهزة توصل لولي أمر كل طالب باللي حصل في المحاضرة، من غير ما تكتب كل رسالة.</p>
            </div>
          </div>
        </div>
      </section>

      {/* الباقي: ولي الأمر والسنتر */}
      <section className="section">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">وللباقي</span>
              <h2>ولي الأمر والسنتر والإدارة</h2>
            </div>
          </div>
          <div className="grid-3">
            <div className="feature">
              <div className="feature-icon"><ShieldCheck size={19} /></div>
              <h3>ولي أمر مطمّن</h3>
              <p className="small muted">يشوف نتائج أبنائه المرتبطين بحسابه بس، وإشعار بالنتيجة والتأخير.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><Ticket size={19} /></div>
              <h3>أكواد السنتر</h3>
              <p className="small muted">السنتر يطبع أكواد بقيمة، والطالب يفكّها فيحصل على الكورس في لحظتها.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><GraduationCap size={19} /></div>
              <h3>إدارة بتراجع وبتقرر</h3>
              <p className="small muted">كل طلب بيتفتح بملفه كامل قبل القرار، والقرار متسجّل بمين وامتى.</p>
            </div>
          </div>
        </div>
      </section>

      {courses.length > 0 && (
        <section className="section is-plain">
          <div className="container">
            <div className="section-title">
              <div>
                <span className="section-eyebrow">من المنصة</span>
                <h2>كورسات مفتوحة الآن</h2>
              </div>
              <Link href="/courses" className="btn btn-outline btn-sm">كل الكورسات <ArrowLeft size={15} /></Link>
            </div>
            <div className="grid-cards">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>جرّبها بحساب تجريبي</h2>
              <p className="small">حسابات جاهزة لكل دور — تشوف المنصة من جوه في دقيقة.</p>
            </div>
            <div className="row gap-8 wrap">
              <Link href="/login" className="btn btn-primary btn-lg">ادخل بحساب تجريبي</Link>
              <Link href="/signup" className="btn btn-outline btn-lg">أنشئ حسابك</Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </>
  );
}
