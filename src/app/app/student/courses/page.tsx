import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PageHead, Progress, Empty, StatusBadge } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { courseProgress, enrolledCourses } from "@/lib/student";
import { fmtDate } from "@/lib/format";

export default async function MyCourses() {
  const user = await requireUser("/app/student/courses");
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
              <Link key={c.id} href={`/app/student/courses/${c.id}`} className="card card-pad hoverable stack gap-8">
                <div className="row between">
                  <span className="badge badge-brand">{c.subject_name}</span>
                  <StatusBadge value="active" text="مشترك" />
                </div>
                <h3 style={{ fontSize: "1rem" }}>{c.title}</h3>
                <p className="xs muted">{c.teacher_display} · {c.grade_name}</p>
                <div className="stack gap-4" style={{ marginTop: 6 }}>
                  <div className="row between xs muted"><span>التقدم</span><span>{p.completed} / {p.total} عنصر</span></div>
                  <Progress value={p.percent} />
                </div>
                <p className="xs muted">ينتهي في {fmtDate(c.expires_at)}</p>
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
