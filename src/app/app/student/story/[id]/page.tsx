import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRoles } from "@/lib/access";
import { fmtDateTime, latinDigits } from "@/lib/format";
import { activeStoriesForStudent, recordStoryView, storyForStudent } from "@/lib/stories";

/**
 * ستوري المدرس للطالب: نص + صورة (لو فيه)، وبيتسجل إنه شافه.
 * أي ستوري مش لمدرس من مدرسينه أو وقته خلص بيرجّع 404.
 */
export default async function StudentStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRoles(["student"], `/app/student/story/${id}`);
  const story = storyForStudent(user.id, id);
  if (!story) notFound();
  recordStoryView(story.id, user.id);
  const others = activeStoriesForStudent(user.id).filter((s) => s.id !== story.id).slice(0, 6);

  return (
    <div className="page stack gap-16">
      <div className="row between wrap gap-8">
        <h1 style={{ fontSize: "1.3rem" }}>ستوري {story.teacher_name}</h1>
        <Link href="/app/student" className="btn btn-outline btn-sm">رجوع للرئيسية</Link>
      </div>
      <article className="card card-pad stack gap-12 story-view">
        <p className="story-body">{latinDigits(story.body)}</p>
        {story.asset_id ? <img src={`/api/files/${story.asset_id}`} alt="صورة الستوري" className="story-image" /> : null}
        <span className="xs muted">{fmtDateTime(story.created_at)} · بيتشال بعد 24 ساعة من نشره</span>
      </article>
      {others.length ? (
        <section className="card card-pad stack gap-8">
          <h3 style={{ fontSize: "1rem" }}>ستوري تاني</h3>
          <div className="row gap-8 wrap">
            {others.map((s) => (
              <Link key={s.id} href={`/app/student/story/${s.id}`} className="btn btn-outline btn-sm">{s.teacher_name}</Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
