import Link from "next/link";
import { BookOpen } from "@/components/icons";
import { PageHead, Progress, Empty, Pct } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { courseProgress, enrolledCourses } from "@/lib/student";
import { ar, fmtDate, gradeBadge, countN } from "@/lib/format";
import { CourseCoverBox, CourseArt, courseArt } from "@/components/CourseCard";

export default async function MyCourses() {
  const user = await requireRoles(["student"], "/app/student/courses");
  const courses = enrolledCourses(user.id);
  return (
    <div className="page">
      <PageHead title="كورساتي" sub="كل الكورسات المشترك بها حاليًا" />
      {courses.length === 0 ? (
        <div className="card"><Empty title="لا توجد كورسات بعد" hint="اختار مدرس وكورس وابدأ." icon={<BookOpen size={20} />} action={<Link href="/courses" className="btn btn-primary btn-sm">تصفح الكورسات</Link>} /></div>
      ) : (
        <div className="grid-cards">
          {courses.map((c) => {
            const p = courseProgress(user.id, c.id);
            return (
              <Link key={c.id} href={`/app/student/courses/${c.id}`} className="crs-card">
                <CourseCoverBox course={c} className="crs-card-cover" />
                <div className="crs-card-body">
                <div className="row between">
                  <span className="xs muted">{c.subject_name}</span>
                  {p.total > 0 ? <span className="crs-pct"><Pct value={p.percent} /></span> : null}
                </div>
                <h3 style={{ fontSize: "1rem" }}>{c.title}</h3>
                <p className="xs muted">{c.teacher_display} · {gradeBadge(c.grade_name)}</p>
                <div className="stack gap-4" style={{ marginTop: 6 }}>
                  <div className="row between xs muted">
                    <span>التقدم</span>
                    <span>{p.total > 0 ? `${ar(p.completed)} من ${countN(p.total, "element")}` : "المحتوى بينزل قريب"}</span>
                  </div>
                  {p.total > 0 ? <Progress value={p.percent} /> : null}
                </div>
                {c.expires_at ? <p className="xs muted">ينتهي في {fmtDate(c.expires_at)}</p> : <p className="xs muted">مفتوح من غير تاريخ انتهاء</p>}
                <div className="row" style={{ justifyContent: "center" }}><span className="ccard-cta">دخول الكورس</span></div>
                </div>
              </Link>
            );
          })}
          <Link href="/courses" className="discover-tile">
            <span className="discover-ico"><BookOpen size={20} /></span>
            <span className="strong">اكتشف كورس جديد</span>
            <span className="xs muted">تصفح كورسات المدرسين المتاحة واشترك في اللي يناسبك.</span>
          </Link>
        </div>
      )}
    </div>
  );
}
