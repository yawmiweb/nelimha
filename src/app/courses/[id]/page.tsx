import Link from "next/link";
import { FavoriteButton } from "@/components/FavoriteButton";
import { isFavorite } from "@/lib/favorites";
import { ShareButton } from "@/components/ShareButton";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText, Lock, PlayCircle, Users } from "@/components/icons";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { Avatar, Money, Pct, StatusBadge } from "@/components/ui";
import { getCourseRow } from "@/lib/access";
import { getSessionUser } from "@/lib/auth";
import { get, all } from "@/lib/db";
import { isEnrolled } from "@/lib/access";
import { courseTree } from "@/lib/content";
import { money, discountedPrice, ar, countN, poundsText, plainGrade, latinDigits, num } from "@/lib/format";
import { ogImageForSubject } from "@/lib/og";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const course = getCourseRow(id);
  if (!course) return {};
  const subject = course.subject_id ? get<any>(`SELECT name_ar FROM subjects WHERE id = ?`, course.subject_id) : null;
  const title = `${course.title} | نِلِمّها`;
  const description = String(course.description ?? course.title).replace(/\s+/g, " ").slice(0, 150);
  const image = ogImageForSubject(subject?.name_ar ?? course.title, course.title);
  return {
    title, description,
    openGraph: { type: "article", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const course = getCourseRow(id);
  if (!course || (course.status !== "published")) notFound();
  const user = await getSessionUser();
  const teacher = get<any>(`SELECT tp.* FROM teacher_profiles tp WHERE tp.user_id = ?`, course.teacher_user_id);
  const subject = course.subject_id ? get<any>(`SELECT name_ar FROM subjects WHERE id = ?`, course.subject_id) : null;
  const grade = course.grade_level_id ? get<any>(`SELECT name_ar FROM grade_levels WHERE id = ?`, course.grade_level_id) : null;
  const system = course.education_system_id ? get<any>(`SELECT name_ar FROM education_systems WHERE id = ?`, course.education_system_id) : null;
  const methods = all<any>(`SELECT * FROM teacher_payment_methods WHERE teacher_user_id = ? AND is_active = 1`, course.teacher_user_id);
  const tree = courseTree(course.id);
  const enrolled = user ? isEnrolled(user.id, course.id) : false;
  const isOwner = user?.id === course.teacher_user_id;
  const lectures = tree.flatMap((u: any) => u.lectures);
  const studentsCount = get<any>(`SELECT COUNT(*) c FROM enrollments WHERE course_id = ? AND status = 'active'`, course.id)?.c ?? 0;
  const chapters = lectures.reduce((n: number, l: any) => n + l.sections.reduce((m: number, s: any) => m + s.items.length, 0), 0);

  const cta = enrolled
    ? { href: `/app/student/courses/${course.id}`, label: "ادخل الكورس" }
    : isOwner ? { href: `/app/teacher/courses/${course.id}`, label: "إدارة الكورس" }
    : { href: user ? `/app/student/subscribe/${course.id}` : `/login?next=/app/student/subscribe/${course.id}`, label: "اشترك في الكورس" };

  return (
    <>
      <PublicHeader />
      <main>
        <div className={`theme-${course.theme_key} theme-head`}>
          <div className="container">
            <div className="row gap-8 wrap" style={{ marginBottom: 10 }}>
              <span className="badge" style={{ background: "rgba(15,11,24,.62)", color: "#fff" }}>{system?.name_ar}</span>
              <span className="badge" style={{ background: "rgba(15,11,24,.62)", color: "#fff" }}>{plainGrade(grade?.name_ar)}</span>
              <span className="badge" style={{ background: "rgba(15,11,24,.62)", color: "#fff" }}>{subject?.name_ar}</span>
            </div>
            <h1 style={{ color: "inherit" }}>{course.title}</h1>
            <p style={{ opacity: .85, marginTop: 8, maxWidth: "65ch" }}>{course.description}</p>
            <div className="row gap-16 wrap small" style={{ marginTop: 14, opacity: .9 }}>
              <span className="row gap-6"><Users size={15} /> {countN(studentsCount, "student")} في الكورس</span>
              <span className="row gap-6"><PlayCircle size={15} /> {countN(lectures.length, "lecture")}</span>
              <span className="row gap-6"><FileText size={15} /> {countN(chapters, "element")} في المحتوى</span>
              <ShareButton title={course.title} className="btn btn-outline btn-sm" />
              {user ? <FavoriteButton courseId={course.id} initial={isFavorite(user.id, course.id)} /> : null}
            </div>
          </div>
        </div>

        <div className="container" style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))", paddingBlock: 24 }}>
          <div className="stack gap-16">
            <section className="card">
              <div className="card-head"><h3>محتوى الكورس</h3><span className="small muted">{countN(lectures.length, "lecture")}</span></div>
              <div className="card-body stack gap-16">
                {tree.map((unit: any) => (
                  <div key={unit.id}>
                    <div className="row between" style={{ marginBottom: 8 }}>
                      <h4 style={{ fontSize: ".95rem" }}>{unit.title}</h4>
                      <span className="xs muted">{countN(unit.lectures.length, "lecture")}</span>
                    </div>
                    <div className="stack gap-8">
                      {unit.lectures.map((l: any, li: number) => (
                        <div key={l.id} className="soft-panel row between gap-12 wrap">
                          <div className="row gap-8">
                            <span className="badge">{li + 1}</span>
                            <div>
                              <div className="strong small">{l.title}</div>
                              <div className="xs muted">{countN(l.sections.length, "section")} · {countN(l.sections.reduce((n: number, s: any) => n + s.items.length, 0), "element")}</div>
                            </div>
                          </div>
                          {!l.is_published ? <StatusBadge value="draft" text="قيد الإعداد" /> : enrolled ? <CheckCircle2 size={18} color="#0f9d58" /> : <Lock size={16} color="var(--muted)" />}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {tree.length === 0 ? <p className="muted small">لم تُضف محاضرات بعد.</p> : null}
              </div>
            </section>

            <section className="card">
              <div className="card-head"><h3>طريقة الدفع</h3></div>
              <div className="card-body">
                <p className="small muted" style={{ marginBottom: 10 }}>
                  حوّل للمدرس مباشرة على الطرق اللي أتاحها هنا، والاشتراك بيتفعّل بعد ما يتأكد من التحويل. ولو فضّلت تدفع من محفظتك، نِلِمّها بتستلم المبلغ وبتوصّله للمدرس بعد خصم عمولتها.
                </p>
                <div className="row gap-8 wrap">
                  {methods.map((m) => <span key={m.id} className="badge badge-info">{m.label}</span>)}
                  {methods.length === 0 ? <span className="small muted">لم يضف المدرس طرق دفع بعد.</span> : null}
                </div>
              </div>
            </section>
          </div>

          <aside className="stack gap-16">
            <div className="card card-pad">
              <div className="row between">
                <span className="muted small">سعر الكورس</span>
                {(() => {
                  const pr = discountedPrice(Number(course.price_cents ?? 0), course.discount_pct);
                  if (pr.hasDiscount) {
                    return (
                      <span className="plan-price">
                        <span className="plan-price-old">{poundsText(pr.base)}</span>
                        <span className="plan-price-now">{poundsText(pr.final)}</span>
                        <span className="plan-chip">خصم <Pct value={pr.pct} /></span>
                      </span>
                    );
                  }
                  return <span style={{ fontSize: "1.4rem", fontWeight: 800 }}>{course.price_cents === 0 ? "مجاني" : money(course.price_cents)}</span>;
                })()}
              </div>
              <div className="divider" />
              <Link href={cta.href} className="btn btn-primary btn-lg btn-block">{cta.label}</Link>
              {enrolled ? <p className="xs muted center-text" style={{ marginTop: 8 }}>أنت مشترك في هذا الكورس.</p> : null}
              <div className="divider" />
              <div className="stack gap-8 small">
                <span className="row gap-6"><CheckCircle2 size={15} color="#0f9d58" /> واجبات مصورة وتصحيح فوري</span>
                <span className="row gap-6"><CheckCircle2 size={15} color="#0f9d58" /> فيديوهات بفصول وملازم PDF</span>
                <span className="row gap-6"><CheckCircle2 size={15} color="#0f9d58" /> متابعة ولي الأمر</span>
              </div>
            </div>

            {teacher ? (
              <div className="card card-pad">
                <div className="row gap-12">
                  <Avatar name={teacher.display_name} size="lg" />
                  <div>
                    <Link href={`/teachers/${teacher.user_id}`} className="strong">{teacher.display_name}</Link>
                    <div className="xs muted">{teacher.headline}</div>
                  </div>
                </div>
                <p className="small muted" style={{ marginTop: 10 }}>{latinDigits(teacher.bio)}</p>
                <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
                  <span className="badge badge-success">مدرس معتمد</span>
                  <span className="badge">{num(Number(latinDigits(teacher.years_experience)) || 0)} سنة خبرة</span>
                  {teacher.governorate ? <span className="badge">{teacher.governorate}</span> : null}
                </div>
                <Link href={`/teachers/${teacher.user_id}`} className="btn btn-outline btn-sm btn-block" style={{ marginTop: 12 }}>صفحة المدرس</Link>
              </div>
            ) : null}
          </aside>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
