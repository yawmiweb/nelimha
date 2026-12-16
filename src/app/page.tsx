import Link from "next/link";
import { ArrowLeft, ClipboardCheck, GraduationCap, ShieldCheck, Ticket, Wallet, MessageCircle, Layers } from "lucide-react";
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
      <section className="hero">
        <div className="container hero-grid is-solo">
          <div className="hero-copy">
            <span className="pill"><GraduationCap size={14} color="#8859FF" /> للثانوية العامة والأزهر والبكالوريا</span>
            <h1>مذاكــرة الثانويــة، مرتبــة في مكــان واحــد</h1>
            <p className="hero-lead">
              محاضرات وملازم وواجبات وامتحانات في شجرة واحدة، بتفتح بالترتيب.
            </p>
            <div className="row gap-8 wrap" style={{ marginTop: 22 }}>
              <Link href="/signup/student" className="btn btn-primary btn-lg">أبـدأ كطالب</Link>
              <Link href="/signup/teacher" className="btn btn-outline btn-lg">انضم كمـدرس</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>
              عندك حساب؟ <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>دخول</Link>
            </p>
          </div>

          <div className="hero-art is-slot" aria-hidden data-slot="landing.hero-visual" />
        </div>
      </section>

      {/* الطالب */}
      <section className="section">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">للطالب</span>
              <h2>تعــرف إنت فين، وتشــوف اللي بعده</h2>
            </div>
          </div>
          <div className="grid-3">
            <div className="feature">
              <div className="feature-icon" data-slot="landing.student-icon"><Layers size={19} /></div>
              <h3>شجــرة محاضرات مش قايمة</h3>
              <p className="small muted">كل محاضرة أقسام جواها أقسام، بعمق زي ما المدرس يحب.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><ShieldCheck size={19} /></div>
              <h3>قفــل بيحمي ترتيبك</h3>
              <p className="small muted">العنصر بيفتح لما اللي قبله يخلص، وسبب القفل مكتوب على طول.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><ClipboardCheck size={19} /></div>
              <h3>تقرير محاضــرة بمحاضرة</h3>
              <p className="small muted">كل فيديو وواجب وامتحان في تقرير واحد تقدر تطبعه.</p>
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
              <h2>محتــواك تحت إيدك، وحسابــك واضح</h2>
            </div>
          </div>
          <div className="grid-3">
            <div className="feature">
              <div className="feature-icon" data-slot="landing.teacher-icon"><Layers size={19} /></div>
              <h3>ابنــي محتواك زي ما تحب</h3>
              <p className="small muted">سمّي الأقسام بأسماءك وحدّد إيه اللي يفتح بعد إيه.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><Wallet size={19} /></div>
              <h3>كل جنيه متسجّــل</h3>
              <p className="small muted">مبيعاتك وعمولة المنصة وصافي اللي هيوصلك في كشف واحد.</p>
            </div>
            <div className="feature">
              <div className="feature-icon"><MessageCircle size={19} /></div>
              <h3>طمّــن ولي الأمر</h3>
              <p className="small muted">رسالة لولي أمر كل طالب باللي حصل في المحاضرة، من غير ما تكتبها.</p>
            </div>
          </div>
        </div>
      </section>

      {/* الباقي: ولي الأمــر والسنتر والإدارة — في سطر واحد لكل واحد */}
      <section className="section">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="section-eyebrow">وللباقي</span>
              <h2>ولي الأمــر والسنتر والإدارة</h2>
            </div>
          </div>
          <ul className="plain-list">
            <li><ShieldCheck size={17} /><span><b>ولي أمر مطمّن</b> — يشوف نتائج أبنائه المرتبطين بحسابه بس.</span></li>
            <li><Ticket size={17} /><span><b>أكواد السنتر</b> — السنتر يطبع أكواد بقيمة، والطالب يفكّها فيحصل على الكورس في لحظتها.</span></li>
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
                <h2>كورســات مفتوحة الآن</h2>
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
              <h2>جرّبهــا بحساب تجريبي</h2>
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
