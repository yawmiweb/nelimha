import Link from "next/link";
import { Alert, Badge, Empty, PageHead } from "@/components/ui";
import { GraduationCap, MessageCircle } from "@/components/icons";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea, requireUser } from "@/lib/access";
import { hasRole } from "@/lib/auth";
import { countN, fmtDate } from "@/lib/format";
import { studentCourseIds, teacherCourseIds, topicsForCourses } from "@/lib/forum";
import { all } from "@/lib/db";
import { createTopicAction } from "./actions";

/**
 * منتدى الكورسات: كل كورس ليه أسئلته. الطالب بيسأل في كورساته، والمدرس بيرد
 * على أسئلة كورساته. مفيش أرقام هواتف ولا رسايل خاصة، كله على الموضوع.
 */
export default async function ForumPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireUser("/app/forum");
  const teacher = hasRole(user, "teacher") || hasRole(user, "teacher_team");
  const area = teacher ? await requireTeacherArea("/app/forum", ["teacher", "teacher_team"]) : null;
  const ownerId = area ? area.id : user.id;
  const courseIds = teacher ? teacherCourseIds(ownerId) : studentCourseIds(user.id);
  const courses = courseIds.length
    ? all<any>(`SELECT id, title FROM courses WHERE id IN (${courseIds.map(() => "?").join(",")}) ORDER BY title`, ...courseIds)
    : [];
  const topics = topicsForCourses(courseIds);

  return (
    <div className="page stack gap-16">
      <PageHead
        title="منتدى الكورسات"
        sub={teacher ? "أسئلة الطلاب في كورساتك، وردودك عليها. الرد بيوصل لكل الطلاب المشتركين." : "اسأل في أي كورس مشترك فيه، وهتلاقي رد المدرس تحت سؤالك."}
      />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      {courses.length === 0 ? (
        <Empty
          title="مفيش كورسات لسه"
          hint={teacher ? "افتح كورس الأول، وبعدها أسئلة الطلاب هتظهر هنا." : "اشترك في كورس الأول، وبعدها تقدر تسأل في منتداه."}
          icon={<GraduationCap size={18} />}
          action={<Link href={teacher ? "/app/teacher/courses" : "/app/student/courses"} className="btn btn-primary btn-sm">شوف الكورسات</Link>}
        />
      ) : (
        <>
          {teacher ? null : (
          <section id="ask" className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>سؤال جديد</h3>
            <form action={createTopicAction} className="form-grid" style={{ marginTop: 10 }}>
              <label className="field">
                <span className="label">الكورس</span>
                <select className="input" name="courseId" required defaultValue="">
                  <option value="" disabled>اختار الكورس</option>
                  {courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </label>
              <label className="field"><span className="label">عنوان السؤال</span><input className="input" name="title" required placeholder="مثال: مش فاهم خطوة التفاضل" /></label>
              <label className="field" style={{ gridColumn: "1 / -1" }}><span className="label">تفاصيل السؤال</span><input className="input" name="body" required placeholder="اكتب اللي وقفت عنده بالظبط، وأي جزء من الدرس." /></label>
              <div style={{ gridColumn: "1 / -1" }}><SubmitButton className="btn btn-primary" pendingText="…">انشر السؤال</SubmitButton></div>
            </form>
          </section>
          )}

          <section className="stack gap-12">
            <div className="row gap-8" style={{ alignItems: "baseline" }}>
              <h3 style={{ fontSize: "1rem", margin: 0 }}>الأسئلة</h3>
              <span className="xs muted">{countN(topics.length, "question")}</span>
            </div>
            {topics.length === 0 ? (
              <Empty
                title="مفيش أسئلة لسه"
                hint="أول سؤال هيفتح الموضوع، وكل رد بيظهر تحته."
                icon={<MessageCircle size={18} />}
                action={teacher ? undefined : <a href="#ask" className="btn btn-primary btn-sm">اسأل أول سؤال</a>}
              />
            ) : topics.map((t) => (
              <Link key={t.id} href={`/app/forum/${t.id}`} className="card card-pad" style={{ display: "grid", gap: 6, textDecoration: "none" }}>
                <div className="row between wrap">
                  <div className="row gap-8 wrap">
                    {t.is_pinned ? <Badge tone="info">مثبّت</Badge> : null}
                    {t.is_locked ? <Badge tone="warn">مقفول</Badge> : null}
                    <b className="small">{t.title}</b>
                  </div>
                  <span className="xs muted">{t.course_title ?? ""}</span>
                </div>
                <span className="xs muted">
                  {t.author_name ?? "طالب"} · {fmtDate(t.created_at)} · {countN(Number(t.replies ?? 0), "reply")}
                </span>
              </Link>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
