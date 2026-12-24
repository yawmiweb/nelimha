import Link from "next/link";
import { ArrowLeft, GraduationCap, ShieldCheck, Ticket, Layers, Search, BookOpen, LineChart, Users, ClipboardList, LifeBuoy, UserPlus, House, Wallet } from "@/components/icons";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { TestModeBanner } from "@/components/TestModeBanner";
import { CourseCard } from "@/components/CourseCard";
import { publishedCourses } from "@/lib/catalog";
import { displayKashida, displayTitle, kashida, kashidaTitle, justify } from "@/lib/kashida";

export default async function Home() {
  const courses = publishedCourses().slice(0, 3);

  return (
    <>
      <TestModeBanner slim />
      <PublicHeader />

      {/* الغلاف: كلام هادي بس، ومكان محجوز للرسمة */}
      <section className="hero is-quiet">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 className="display-title">{displayKashida("مذاكرة الثانوية، مرتّبة في مكان واحد")}</h1>
            <p className="hero-lead">
              {justify("محاضرات وملازم وواجبات وامتحانات في شجرة واحدة بتفتح بالترتيب، للثانوية العامة والأزهر والبكالوريا.")}
            </p>
            <form className="hero-search" action="/courses" role="search">
              <Search size={17} className="hero-search-icon" aria-hidden />
              <input
                className="hero-search-input"
                type="search"
                name="q"
                placeholder={kashida("ابحث عن كورس أو مدرس")}
                aria-label="ابحث عن كورس أو مدرس"
              />
              <button type="submit" className="btn btn-primary btn-sm">{kashida("بحث")}</button>
            </form>
            <div className="row gap-8 wrap" style={{ marginTop: 22 }}>
              <Link href="/signup/student" className="btn btn-primary btn-lg">{kashida("أبدأ كطالب")}</Link>
              <Link href="/signup/teacher" className="btn btn-outline btn-lg">{kashida("انضم كمدرس")}</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>
              {justify("عندك حساب؟")}{" "}
              <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>{kashida("دخول")}</Link>
            </p>
          </div>

          {/* الشكل: شاشة الطالب الحقيقية من المنصة نفسها، مش رسم ولا صورة عامة */}
          <div className="hero-phone">
            <img src="/hero/app-home.png" alt="شاشة الطالب في نِلِمّها: كورساتك ومتوسط درجاتك وتسليماتك ونقاطك" width={390} height={844} loading="lazy" />
          </div>
        </div>
      </section>

      {/* المميزات: تلات مجموعات، كل واحدة لشخص، وكل كارت مكتوب بالمكسب */}
      <section className="section" id="features">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">{kashida("المميزات")}</span>
              <h2>{kashida("كل أدوات رحلتك التعليمية في مكان واحد")}</h2>
              <p className="small muted" style={{ marginTop: 6, maxWidth: "62ch" }}>
                {justify("اللي بتاخده فعلًا من نلمها، لكل واحد في البيت: الطالب، والمدرس، وولي الأمر.")}
              </p>
            </div>
          </div>

          {/* للطالب */}
          <div className="feature-group">
            <h3 className="feature-group-title">{kashida("للطالب")}</h3>
            <div className="benefits">
              <article className="benefit">
                <div className="feature-icon" data-slot="landing.student-icon"><BookOpen size={19} /></div>
                <h4>{displayTitle("كورساتك ومحاضراتك في مكان واحد")}</h4>
                <p className="small muted">{justify("افتح كورساتك، شوف المحاضرات والملازم، وسلّم الواجب من نفس المكان.")}</p>
                <Link href="/courses" className="benefit-link">{kashida("اتفرج على الكورسات")} <ArrowLeft size={14} /></Link>
              </article>
              <article className="benefit">
                <div className="feature-icon"><ClipboardList size={19} /></div>
                <h4>{displayTitle("واجباتك وامتحاناتك بالترتيب")}</h4>
                <p className="small muted">{justify("كل واجب وامتحان بيفتح في وقته، وتعرف اللي مطلوب منك النهارده.")}</p>
              </article>
              <article className="benefit">
                <div className="feature-icon"><LineChart size={19} /></div>
                <h4>{displayTitle("تعرف غلطك فين بعد كل امتحان")}</h4>
                <p className="small muted">{justify("نتايجك والأسئلة اللي غلطت فيها بتظهرلك، فتراجع اللي محتاج مراجعة.")}</p>
              </article>
              <article className="benefit">
                <div className="feature-icon"><LifeBuoy size={19} /></div>
                <h4>{displayTitle("الشرح والملازم في متناولك")}</h4>
                <p className="small muted">{justify("مركز المساعدة فيه الشرح خطوة بخطوة، وملفات تفتحها وقت ما تحتاج.")}</p>
                <Link href="/help" className="benefit-link">{kashida("افتح مركز المساعدة")} <ArrowLeft size={14} /></Link>
              </article>
              <article className="benefit is-soon">
                <span className="benefit-tag">{kashida("قريبًا")}</span>
                <div className="feature-icon"><Ticket size={19} /></div>
                <h4>{displayTitle("كتب المدرس وأدواتك توصل للبيت")}</h4>
                <p className="small muted">{justify("كتب ومذكرات المدرس، وأكواد الكتب، والأدوات المدرسية توصلك لحد باب البيت.")}</p>
              </article>
              <article className="benefit">
                <div className="feature-icon"><Wallet size={19} /></div>
                <h4>{displayTitle("محفظتك تشتغل من غير انتظار")}</h4>
                <p className="small muted">{justify("اشحن رصيدك مرة، واشتري الكورس على طول من غير ما تستنى موافقة.")}</p>
                <Link href="/app/student/wallet" className="benefit-link">{kashida("افتح محفظتك")} <ArrowLeft size={14} /></Link>
              </article>
            </div>
          </div>

          {/* للمدرس */}
          <div className="feature-group">
            <h3 className="feature-group-title">{kashida("للمدرس")}</h3>
            <div className="benefits">
              <article className="benefit">
                <div className="feature-icon" data-slot="landing.teacher-icon"><Layers size={19} /></div>
                <h4>{displayTitle("محتواك وطلابك تحت إيدك")}</h4>
                <p className="small muted">{justify("رتّب كورساتك بالطريقة اللي تفهمها، واعرف مين اشترك فيها.")}</p>
              </article>
              <article className="benefit">
                <div className="feature-icon"><Users size={19} /></div>
                <h4>{displayTitle("صفحتك توصل للطلاب")}</h4>
                <p className="small muted">{justify("صفحة المدرس بتعرض كورساتك وتفاصيلك، والطالب بيوصلك منها.")}</p>
                <Link href="/teachers" className="benefit-link">{kashida("شوف صفحات المدرسين")} <ArrowLeft size={14} /></Link>
              </article>
              <article className="benefit">
                <div className="feature-icon"><UserPlus size={19} /></div>
                <h4>{displayTitle("ابدأ تنشر كورساتك")}</h4>
                <p className="small muted">{justify("سجّل كمدرس، وجهّز كورسك الأول، وخلي الطلاب يوصلوك.")}</p>
                <Link href="/signup/teacher" className="benefit-link">{kashida("سجل كمدرس")} <ArrowLeft size={14} /></Link>
              </article>
            </div>
          </div>

          {/* ولي الأمر */}
          <div className="feature-group">
            <h3 className="feature-group-title">{kashida("ولي الأمر")}</h3>
            <div className="benefits">
              <article className="benefit">
                <div className="feature-icon"><House size={19} /></div>
                <h4>{displayTitle("ابنك على مسمع منك")}</h4>
                <p className="small muted">{justify("تابع الابن المرتبط بحسابك وشوف نتايجه من مساحة ولي الأمر.")}</p>
              </article>
              <article className="benefit">
                <div className="feature-icon"><ShieldCheck size={19} /></div>
                <h4>{displayTitle("خصوصية البيت محفوظة")}</h4>
                <p className="small muted">{justify("بتشوف نتايج أبنائك المرتبطين بحسابك بس، ومحدش بيشوف غير اللي ليه حق.")}</p>
              </article>
              <article className="benefit">
                <div className="feature-icon"><LifeBuoy size={19} /></div>
                <h4>{displayTitle("لو احتجت مساعدة")}</h4>
                <p className="small muted">{justify("مركز المساعدة بيشرح الحساب والمتابعة خطوة بخطوة، من غير ما تسأل حد.")}</p>
                <Link href="/help" className="benefit-link">{kashida("افتح مركز المساعدة")} <ArrowLeft size={14} /></Link>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* الإدارة: سطر واحد رفيع، مش باند لوحده */}
      <section className="section is-strip">
        <div className="container">
          <ul className="plain-list">
            <li><GraduationCap size={17} /><span><b>{kashida("الإدارة بتراجع وبتقرر")}</b>، {justify("كل طلب بيتفتح بملفه كامل قبل القرار، والقرار متسجّل بمين وامتى.")}</span></li>
          </ul>
        </div>
      </section>

      {courses.length > 0 && (
        <section className="section is-plain">
          <div className="container">
            <div className="section-title">
              <div>
                <span className="section-eyebrow">{kashida("من المنصة")}</span>
                <h2>{kashida("كورسات مفتوحة الآن")}</h2>
              </div>
              <Link href="/courses" className="btn btn-outline btn-sm">{kashida("كل الكورسات")} <ArrowLeft size={15} /></Link>
            </div>
            <div className="grid-cards">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>{kashida("جرّبها بحساب تجريبي")}</h2>
              <p className="small">{justify("حسابات جاهزة لكل دور، تشوف المنصة من جوه في دقيقة.")}</p>
            </div>
            <div className="row gap-8 wrap">
              <Link href="/login" className="btn btn-primary btn-lg">{kashida("ادخل بحساب تجريبي")}</Link>
              <Link href="/signup" className="btn btn-outline btn-lg">{kashida("أنشئ حسابك")}</Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </>
  );
}
