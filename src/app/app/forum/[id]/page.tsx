import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Badge, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea, requireUser } from "@/lib/access";
import { hasRole } from "@/lib/auth";
import { countN, fmtDate } from "@/lib/format";
import { repliesOf, studentCourseIds, teacherCourseIds, topicById } from "@/lib/forum";
import { all } from "@/lib/db";
import { deleteReplyAction, deleteTopicAction, moderateTopicAction, replyAction } from "../actions";

export default async function ForumTopicPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/forum/${id}`);
  const teacher = hasRole(user, "teacher") || hasRole(user, "teacher_team");
  const area = teacher ? await requireTeacherArea("/app/forum", ["teacher", "teacher_team"]) : null;
  const ownerId = area ? area.id : user.id;
  const courseIds = teacher ? teacherCourseIds(ownerId) : studentCourseIds(user.id);
  const topic = topicById(id);
  if (!topic || !courseIds.includes(String(topic.course_id))) notFound();
  const replies = repliesOf(id);
  const canModerate = teacher && teacherCourseIds(ownerId).includes(String(topic.course_id));

  return (
    <div className="page stack gap-16">
      <PageHead
        title={topic.title}
        sub={`${topic.course_title ?? ""} · ${topic.author_name ?? "طالب"} · ${fmtDate(topic.created_at)}`}
        actions={<Link href="/app/forum" className="btn btn-outline">المنتدى</Link>}
      />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section className="card card-pad stack gap-8">
        <div className="row gap-8 wrap">
          {topic.is_pinned ? <Badge tone="info">مثبّت</Badge> : null}
          {topic.is_locked ? <Badge tone="warn">مقفول</Badge> : null}
        </div>
        <p className="small" style={{ margin: 0, lineHeight: 1.9 }}>{topic.body}</p>
        {canModerate ? (
          <div className="row gap-8 wrap">
            <form action={moderateTopicAction}>
              <input type="hidden" name="topicId" value={topic.id} />
              <input type="hidden" name="flag" value="is_pinned" />
              <input type="hidden" name="value" value={topic.is_pinned ? "0" : "1"} />
              <SubmitButton className="btn btn-soft btn-sm" pendingText="…">{topic.is_pinned ? "شيل التثبيت" : "ثبّت السؤال"}</SubmitButton>
            </form>
            <form action={moderateTopicAction}>
              <input type="hidden" name="topicId" value={topic.id} />
              <input type="hidden" name="flag" value="is_locked" />
              <input type="hidden" name="value" value={topic.is_locked ? "0" : "1"} />
              <SubmitButton className="btn btn-soft btn-sm" pendingText="…">{topic.is_locked ? "افتح الردود" : "اقفل الردود"}</SubmitButton>
            </form>
            <form action={deleteTopicAction}>
              <input type="hidden" name="topicId" value={topic.id} />
              <SubmitButton className="btn btn-danger-soft btn-sm" pendingText="…" confirm="الموضوع وكل ردوده هيختفوا من المنتدى. متأكد؟">احذف الموضوع</SubmitButton>
            </form>
          </div>
        ) : topic.author_user_id === user.id ? (
          <form action={deleteTopicAction}>
            <input type="hidden" name="topicId" value={topic.id} />
            <SubmitButton className="btn btn-danger-soft btn-sm" pendingText="…" confirm="الموضوع وكل ردوده هيختفوا من المنتدى. متأكد؟">احذف سؤالي</SubmitButton>
          </form>
        ) : null}
      </section>

      <section className="stack gap-8">
        <div className="row gap-8" style={{ alignItems: "baseline" }}>
          <h3 style={{ fontSize: "1rem", margin: 0 }}>الردود</h3>
          <span className="xs muted">{countN(replies.length, "reply")}</span>
        </div>
        {replies.length === 0 ? <span className="xs muted">مفيش ردود لسه.</span> : replies.map((r: any) => (
          <div key={r.id} className="card card-pad" style={{ display: "grid", gap: 6 }}>
            <div className="row between wrap">
              <div className="row gap-8 wrap">
                <b className="small">{r.author_name ?? "مستخدم"}</b>
                {r.by_teacher ? <Badge tone="success">مدرس</Badge> : null}
              </div>
              <span className="xs muted">{fmtDate(r.created_at)}</span>
            </div>
            <p className="small" style={{ margin: 0, lineHeight: 1.9 }}>{r.body}</p>
            {(r.author_user_id === user.id || canModerate) ? (
              <form action={deleteReplyAction}>
                <input type="hidden" name="replyId" value={r.id} />
                <SubmitButton className="btn btn-ghost btn-sm" pendingText="…" confirm="الرد هيختفي من الموضوع. متأكد؟">احذف الرد</SubmitButton>
              </form>
            ) : null}
          </div>
        ))}
      </section>

      {topic.is_locked ? (
        <Alert tone="info">الموضوع مقفول، مفيش ردود جديدة عليه.</Alert>
      ) : (
        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>{canModerate ? "ردّك على السؤال" : "رد على السؤال"}</h3>
          <form action={replyAction} className="stack gap-8" style={{ marginTop: 10 }}>
            <input type="hidden" name="topicId" value={topic.id} />
            <input className="input" name="body" required placeholder={canModerate ? "اشرح الحل خطوة بخطوة." : "اكتب ردك أو استفسارك."} />
            <div><SubmitButton className="btn btn-primary" pendingText="…">انشر الرد</SubmitButton></div>
          </form>
        </section>
      )}
    </div>
  );
}
