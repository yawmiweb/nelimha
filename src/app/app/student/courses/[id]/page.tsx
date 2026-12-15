import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, FileText, HelpCircle, Image as ImageIcon, Link2, Lock, Megaphone, PlayCircle, Unlock } from "lucide-react";
import { PageHead, Progress, StatusBadge, pl } from "@/components/ui";
import { canAccessCourseContent, coursePermissions, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, courseTree, evaluateRule, getRule } from "@/lib/content";
import { courseProgress } from "@/lib/student";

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

  return (
    <div className="page">
      <PageHead
        title={course.title}
        sub={`${pl(tree.length, "وحدة واحدة", "وحدتان", "وحدات")} · ${pl(tree.reduce((n: number, u: any) => n + u.lectures.length, 0), "محاضرة واحدة", "محاضرتان", "محاضرات")}`}
        actions={<Link href="/app/student/courses" className="btn btn-outline btn-sm">كورساتي</Link>}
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
    </div>
  );
}
