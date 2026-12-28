import { pl, Empty } from "@/components/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText, PlayCircle, BookOpen } from "@/components/icons";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { PreviewBar } from "@/components/PreviewBar";
import { money } from "@/lib/format";
import { CourseArt, courseArt } from "@/components/CourseCard";

export default async function PreviewCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireTeacherArea(`/app/teacher/preview/course/${id}`, ["teacher", "teacher_team", "academy", "admin"]);
  const course = get<any>(`SELECT c.*, u.full_name AS teacher_name, tp.display_name FROM courses c JOIN users u ON u.id = c.teacher_user_id
    LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id WHERE c.id = ?`, id);
  if (!course) notFound();
  if (course.teacher_user_id !== user.id && user.primary_role !== "admin") notFound();
  const units = all<any>(`SELECT * FROM course_units WHERE course_id = ? ORDER BY position`, id);
  const lectures = all<any>(`SELECT l.* FROM lectures l JOIN course_units cu ON cu.id = l.unit_id WHERE cu.course_id = ? ORDER BY cu.position, l.position`, id);
  const items = all<any>(`SELECT ci.*, ls.title AS section_title, ls.lecture_id FROM content_items ci JOIN lecture_sections ls ON ls.id = ci.section_id
    JOIN lectures l ON l.id = ls.lecture_id JOIN course_units cu ON cu.id = l.unit_id WHERE cu.course_id = ? ORDER BY ci.position`, id);

  return (
    <>
      <PreviewBar label={`معاينة: ${course.title}`} exitHref={`/app/teacher/courses/${course.id}`} />
      <div className="page stack gap-16">
        <div className="cover-card">
          <div className="cover" style={{ aspectRatio: "16 / 9" }}>
            {course.cover_svg ? (
              <div className="ccard-art-svg" dangerouslySetInnerHTML={{ __html: course.cover_svg }} />
            ) : (
              <CourseArt seed={courseArt(course).seed} subject={(course)?.subject_name ?? (course)?.title} />
            )}
          </div>
          <div className="cover-body">
            <div className="row gap-6 wrap">
              <span className="badge badge-brand">{course.status === "published" ? "منشور" : "مسودة"}</span>
              <span className="badge">{money(course.price_cents)}</span>
            </div>
            <h1 style={{ fontSize: "1.4rem" }}>{course.title}</h1>
            <p className="small muted">{course.description}</p>
            <p className="small strong">المدرس: {course.display_name ?? course.teacher_name}</p>
            <div className="row gap-8 wrap" style={{ marginTop: 8 }}>
              <span className="btn btn-primary" aria-disabled="true" title="زرار معطّل في المعاينة">ابدأ الكورس</span>
              <span className="btn btn-outline" aria-disabled="true">اشترك في الكورس</span>
              <span className="xs muted">الأزرار معطّلة في وضع المعاينة لأنك المدرس.</span>
            </div>
          </div>
        </div>
        <section className="card">
          <div className="card-head"><h3>محتوى الكورس</h3><span className="xs muted">{pl(lectures.length, "محاضرة واحدة", "محاضرتان", "محاضرات")} · {pl(items.length, "عنصر واحد", "عنصران", "عناصر")}</span></div>
          <div className="card-body stack gap-8">
            {units.map((u) => (
              <div key={u.id} className="stack gap-4">
                <div className="small strong muted">{u.title}</div>
                {lectures.filter((l) => l.unit_id === u.id).map((l) => (
                  <div key={l.id} className="soft-panel stack gap-6">
                    <div className="row between"><span className="small strong">{l.title}</span><span className="badge">{l.is_published ? "منشورة" : "مسودة"}</span></div>
                    {items.filter((i) => i.lecture_id === l.id).map((i) => (
                      <Link key={i.id} href={`/app/teacher/preview/lecture/${i.id}`} className="lesson-row">
                        <span className="lesson-num">{i.type.startsWith("video") ? <PlayCircle size={14} /> : <FileText size={14} />}</span>
                        <span className="small grow">{i.title}</span>
                        <span className="xs muted">{i.is_visible ? "ظاهر" : "مخفي"}</span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            ))}
            {items.length === 0 ? <Empty icon={<BookOpen size={22} />} title="مفيش محتوى لسه" hint="ضيف محاضرات من محرر الكورس، وهتظهر هنا بالشكل اللي الطالب هيشوفه." /> : null}
          </div>
        </section>
        <div className="row gap-8"><CheckCircle2 size={16} color="#0f9d58" /><span className="small muted">دي نفس الشاشة اللي الطالب هيشوفها بعد الاشتراك.</span></div>
      </div>
    </>
  );
}
