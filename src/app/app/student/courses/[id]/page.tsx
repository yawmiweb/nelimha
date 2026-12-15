import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, FileText, HelpCircle, Image as ImageIcon, Link2, Lock, Megaphone, PlayCircle, Unlock } from "lucide-react";
import { PageHead, Progress, StatusBadge, pl } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { createTicketAction } from "@/app/app/student/actions";
import { fmtRelative } from "@/lib/format";
import { canAccessCourseContent, coursePermissions, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, courseTree, evaluateRule, getRule } from "@/lib/content";
import { courseProgress } from "@/lib/student";
import { all, get } from "@/lib/db";

const ICONS: Record<string, any> = {
  video_youtube: PlayCircle, video_file: PlayCircle, pdf: FileText, image: ImageIcon,
  link: Link2, assessment: HelpCircle, analysis_file: FileText, announcement: Megaphone,
};
const TYPE_LABELS: Record<string, string> = {
  video_youtube: "فيديو", video_file: "فيديو", pdf: "ملف PDF", image: "صورة",
  link: "رابط", assessment: "تقييم", analysis_file: "ملف تحليل", announcement: "تعليمات",
};

export default async function CoursePlayer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/student/courses/${id}`);
  const course = getCourseRow(id);
  if (!course) notFound();
  const perms = coursePermissions(user, course);
  if (perms.canManage) redirect(`/app/teacher/courses/${id}`);
  if (!canAccessCourseContent(user, course)) redirect(`/app/student/subscribe/${id}`);

  const tree = courseTree(course.id);
  const ctx = buildAccessContext(user.id, course.id);
  const progress = courseProgress(user.id, course.id);
  const support = get<any>(`SELECT * FROM course_support_settings WHERE course_id = ?`, course.id);
  const supportOpen = support ? support.is_enabled === 1 : false;
  const myTickets = all<any>(
    `SELECT * FROM support_tickets WHERE scope = 'course' AND scope_id = ? AND requester_user_id = ? ORDER BY updated_at DESC`,
    course.id, user.id
  );

  return (
    <div className="page">
      <PageHead
        title={course.title}
        sub={`${pl(tree.length, "وحدة واحدة", "وحدتان", "وحدات")} · ${pl(tree.reduce((n: number, u: any) => n + u.lectures.length, 0), "محاضرة واحدة", "محاضرتان", "محاضرات")}`}
        actions={<><a href="#support" className="btn btn-ghost btn-sm">الدعم</a><Link href="/app/student/courses" className="btn btn-outline btn-sm">كورساتي</Link></>}
      />
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="row between small" style={{ marginBottom: 6 }}>
          <span className="muted">تقدمك في الكورس</span>
          <span className="strong">{progress.percent}%</span>
        </div>
        <Progress value={progress.percent} />
      </div>

      <div className="stack gap-16">
        {tree.map((unit: any, ui: number) => (
          <section key={unit.id} className="card">
            <div className="card-head">
              <h3>{unit.title}</h3>
              <span className="xs muted">{pl(unit.lectures.length, "محاضرة واحدة", "محاضرتان", "محاضرات")}</span>
            </div>
            <div className="card-body stack gap-12">
              {unit.lectures.map((l: any, li: number) => {
                const sectionRule = l.sections[0]?.unlock_rule_id ? getRule(l.sections[0].unlock_rule_id) : null;
                const lectureLocked = sectionRule ? evaluateRule(sectionRule, ctx, "section", l.sections[0].id).locked : false;
                return (
                  <details key={l.id} open={ui === 0 && li === 0} className="soft-panel">
                    <summary className="row between gap-8" style={{ cursor: "pointer", listStyle: "none" }}>
                      <span className="row gap-8">
                        <span className="badge">{ui + 1}.{li + 1}</span>
                        <span className="strong small">{l.title}</span>
                        {!l.is_published ? <StatusBadge value="draft" text="قيد الإعداد" /> : null}
                        {lectureLocked ? <Lock size={14} color="var(--accent)" /> : <Unlock size={14} color="var(--muted)" />}
                      </span>
                      <span className="xs muted">{pl(l.sections.reduce((n: number, s: any) => n + s.items.length, 0), "عنصر واحد", "عنصران", "عناصر")}</span>
                    </summary>
                    <div className="stack gap-6" style={{ marginTop: 10 }}>
                      {l.sections.map((s: any) => (
                        <div key={s.id} className="stack gap-6">
                          <div className="xs muted" style={{ marginBottom: 4 }}>{s.title}</div>
                          <div className="outline-items">
                          {s.items.map((it: any) => {
                            const rule = getRule(it.unlock_rule_id ?? s.unlock_rule_id);
                            const res = evaluateRule(rule, ctx, it.unlock_rule_id ? "item" : "section", it.unlock_rule_id ? it.id : s.id);
                            const Icon = ICONS[it.type] ?? FileText;
                            const href = it.type === "assessment" ? `/app/student/assessments/${it.assessment_id}` : `/app/student/items/${it.id}`;
                            const done = ctx.completions.has(it.id);
                            return (
                              <div key={it.id} className="row between gap-8" style={{ padding: "6px 0" }}>
                                <span className="row gap-8">
                                  {done ? <CheckCircle2 size={15} color="var(--primary)" /> : <Icon size={15} color="var(--muted)" />}
                                  <span className="small">{it.title}</span>
                                  <span className="xs muted">{TYPE_LABELS[it.type] ?? it.type}</span>
                                </span>
                                {res.locked ? (
                                  <span className="badge badge-warn" title={res.reasons.join(" · ")}><Lock size={11} /> مقفول</span>
                                ) : (
                                  <Link href={href} className="btn btn-ghost btn-sm">افتح</Link>
                                )}
                              </div>
                            );
                          })}
                          </div>
                          {s.items.length === 0 ? <p className="xs muted">لا يوجد محتوى في هذا القسم.</p> : null}
                        </div>
                      ))}
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <section className="card card-pad" id="support" style={{ marginTop: 16 }}>
        <div className="row between gap-8">
          <h3 style={{ fontSize: "1rem" }}>الدعم</h3>
          <span className="pill">دعم الكورس</span>
        </div>
        {supportOpen ? (
          <>
            <p className="small muted" style={{ marginTop: 4 }}>
              {support?.reply_hours ? `مواعيد الرد: ${support.reply_hours}. ` : ""}
              {support?.reply_note ? support.reply_note : "ابعت سؤالك والمدرس هيرد عليك هنا."}
            </p>
            {support?.whatsapp ? (
              <a className="btn btn-outline btn-sm" href={`https://wa.me/20${String(support.whatsapp).replace(/^0+/, "")}`} target="_blank" rel="noreferrer" style={{ marginBottom: 10 }}>
                واتساب المدرس
              </a>
            ) : null}
            <form action={createTicketAction} className="form-grid-1">
              <input type="hidden" name="scope" value="course" />
              <input type="hidden" name="scopeId" value={course.id} />
              <input type="hidden" name="category" value="سؤال في الكورس" />
              <label className="field"><span className="label">عنوان السؤال</span>
                <input className="input" name="subject" required placeholder="اكتب عنوان قصير للسؤال" />
              </label>
              <label className="field"><span className="label">التفاصيل</span>
                <textarea className="textarea" name="body" required placeholder="اشرح سؤالك بالتفصيل" />
              </label>
              <SubmitButton className="btn btn-primary btn-sm">ابعت السؤال للمدرس</SubmitButton>
            </form>
          </>
        ) : (
          <p className="small muted" style={{ marginTop: 4 }}>
            المدرس مقفل دعم الكورس دلوقتي. لو عندك مشكلة في الحساب أو التطبيق، دعم نِلِمّها موجود دايمًا.
          </p>
        )}
        <div className="stack gap-6" style={{ marginTop: 12 }}>
          {myTickets.length === 0 ? null : myTickets.map((t) => (
            <Link key={t.id} href={`/app/support/${t.id}`} className="soft-panel row between gap-8 hoverable">
              <span>
                <div className="small strong">{t.subject}</div>
                <div className="xs muted">{fmtRelative(t.updated_at)}</div>
              </span>
              <StatusBadge value={t.status} />
            </Link>
          ))}
        </div>
        <p className="xs muted" style={{ marginTop: 10 }}>
          للفواتير والحساب والتطبيق: <Link href="/app/support">دعم نِلِمّها</Link>.
        </p>
      </section>
    </div>
  );
}
