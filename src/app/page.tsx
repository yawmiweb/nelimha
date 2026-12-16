import Link from "next/link";
import { ArrowLeft, GraduationCap, ShieldCheck, Ticket, Layers, Search, BookOpen, LineChart, Users } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { TestModeBanner } from "@/components/TestModeBanner";
import { CourseCard } from "@/components/CourseCard";
import { publishedCourses } from "@/lib/catalog";

export default async function Home() {
  const courses = publishedCourses().slice(0, 3);

  return (
    <>
      <TestModeBanner slim />
      <PublicHeader />

      {/* الغلاف: كلام هادي بس، ومكان محجوز للرسمة */}
      <section className="hero is-quiet">
        <div className="container hero-grid is-solo">
          <div className="hero-copy">
            <span className="pill"><GraduationCap size={14} color="#8859FF" /> للثانوية العامة والأزهر والبكالوريا</span>
            <h1>مذاكرة الثانوية، مرتّبة في مكان واحد</h1>
            <p className="hero-lead">
              محاضرات وملازم وواجبات وامتحانات في شجرة واحدة، بتفتح بالترتيب.
            </p>
            <form className="hero-search" action="/courses" role="search">
              <Search size={17} className="hero-search-icon" aria-hidden />
              <input
                className="hero-search-input"
                type="search"
                name="q"
                placeholder="ابحث عن كورس أو مدرس"
                aria-label="ابحث عن كورس أو مدرس"
              />
              <button type="submit" className="btn btn-primary btn-sm">بحث</button>
            </form>
            <div className="row gap-8 wrap" style={{ marginTop: 22 }}>
              <Link href="/signup/student" className="btn btn-primary btn-lg">أبدـأ كطالب</Link>
              <Link href="/signup/teacher" className="btn btn-outline btn-lg">انضم كمـدرس</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>
              عندك حساب؟ <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>دخول</Link>
            </p>
          </div>

          <div className="hero-art is-slot" aria-hidden data-slot="landing.hero-visual" />
        </div>
      </section>

      {/* المميزات: اللي الطالب والمدرس وولي الأمر بيكسبوه فعلًا */}
      <section className="section" id="features">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">المميزات</span>
              <h2>كل أدوات رحلتك التعليمية في مكان واحد</h2>
              <p className="small muted" style={{ marginTop: 6, maxWidth: "62ch" }}>
                اللي بتاخده فعلًا من نِلِّمها، للطالب والمدرس وولي الأمر.
              </p>
            </div>
          </div>
          <div className="benefits">
            <article className="benefit">
              <span className="benefit-badge">طالب</span>
              <div className="feature-icon" data-slot="landing.student-icon"><BookOpen size={19} /></div>
              <h3>كورساتك ومحاضراتك في مكان واحد</h3>
              <p className="small muted">افتح كورساتك، شوف المحاضرات والملازم، وسلّم الواجب من نفس المكان.</p>
              <Link href="/courses" className="benefit-link">اتفرج على الكورسات <ArrowLeft size={14} /></Link>
            </article>
            <article className="benefit">
              <span className="benefit-badge">طالب</span>
              <div className="feature-icon"><LineChart size={19} /></div>
              <h3>تعرف غلطك فين بعد كل امتحان</h3>
              <p className="small muted">نتايجك والأسئلة اللي غلطت فيها بتظهرلك، فتراجع اللي محتاج مراجعة.</p>
            </article>
            <article className="benefit">
              <span className="benefit-badge">مدرس</span>
              <div className="feature-icon" data-slot="landing.teacher-icon"><Layers size={19} /></div>
              <h3>محتواك وطلابك تحت إيدك</h3>
              <p className="small muted">رتّب كورساتك بالطريقة اللي تفهمها، واعرف مين اشترك فيها.</p>
              <Link href="/teachers" className="benefit-link">شوف صفحات المدرسين <ArrowLeft size={14} /></Link>
            </article>
            <article className="benefit is-soon">
              <span className="benefit-badge">طالب</span>
              <span className="benefit-tag">قريبًا</span>
              <div className="feature-icon"><Ticket size={19} /></div>
              <h3>كتب المدرس وأدواتك توصل للبيت</h3>
              <p className="small muted">كتب ومذكرات المدرس، وأكواد الكتب، والأدوات المدرسية — توصلك لحد باب البيت.</p>
            </article>
            <article className="benefit">
              <span className="benefit-badge">ولي أمر</span>
              <div className="feature-icon"><Users size={19} /></div>
              <h3>ابنك على مسمع منك</h3>
              <p className="small muted">تابع الابن المرتبط بحسابك وشوف نتايجه من مساحة ولي الأمر.</p>
            </article>
          </div>
        </div>
      </section>

      {/* الباقي: ولي الأمر والسنتر والإدارة — في سطر واحد لكل واحد */}
      <section className="section">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">وللباقي</span>
              <h2>ولي الأمر والإدارة</h2>
            </div>
          </div>
          <ul className="plain-list">
            <li><ShieldCheck size={17} /><span><b>ولي أمر مطمّن</b> — يشوف نتائج أبنائه المرتبطين بحسابه بس.</span></li>
            <li><GraduationCap size={17} /><span><b>إدارة بتراجع وبتقرر</b> — كل طلب بيتفتح بملفه كامل قبل القرار، والقرار متسجّل بمين وامتى.</span></li>
          </ul>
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
