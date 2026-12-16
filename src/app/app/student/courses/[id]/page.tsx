import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check, ChevronDown, Lock, PlayCircle, FileText, ClipboardList, PenLine, Image as ImageIcon, Link2, Clock } from "lucide-react";
import { PageHead, Progress, StatusBadge, pl } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { createTicketAction } from "@/app/app/student/actions";
import { fmtRelative } from "@/lib/format";
import { canAccessCourseContent, coursePermissions, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, courseTree, evaluateRule, getRule } from "@/lib/content";
import { courseProgress } from "@/lib/student";
import { all, get } from "@/lib/db";

const GROUP_LABELS: Record<string, string> = {
  explain: "الشرح",
  practice: "التطبيق التفاعلي",
  submit: "تسليم الواجب",
  exam: "الامتحان",
};
const GROUP_ORDER = ["explain", "practice", "submit", "exam"];

function itemIcon(type: string, group: string) {
  if (type === "assessment") return group === "exam" ? PenLine : ClipboardList;
  if (type === "pdf" || type === "analysis_file") return FileText;
  if (type === "image") return ImageIcon;
  if (type === "link") return Link2;
  return PlayCircle;
}

function itemKindLabel(type: string, group: string) {
  if (type === "assessment") return group === "exam" ? "امتحان" : "واجب";
  if (type === "pdf" || type === "analysis_file") return "ملف PDF";
  if (type === "image") return "صورة";
  if (type === "link") return "رابط";
  return "فيديو";
}

function actionLabel(type: string, group: string) {
  if (type === "assessment") return group === "exam" ? "ابدأ الامتحان" : "تسليم الواجب";
  if (type === "pdf" || type === "analysis_file") return "فتح الملف";
  if (type === "image") return "عرض";
  if (type === "link") return "فتح";
  return "مشاهدة";
}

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
  const teacher = get<any>(
    `SELECT u.full_name, tp.display_name FROM users u LEFT JOIN teacher_profiles tp ON tp.user_id = u.id WHERE u.id = ?`,
    course.teacher_user_id
  );
  const meta = get<any>(
    `SELECT g.name_ar AS grade_name, s.name_ar AS subject_name
     FROM courses c LEFT JOIN grade_levels g ON g.id = c.grade_level_id LEFT JOIN subjects s ON s.id = c.subject_id
     WHERE c.id = ?`, course.id
  );

  const allItems = tree.flatMap((u: any) => u.lectures).flatMap((l: any) => l.sections).flatMap((s: any) => s.items);
  const assessmentIds = allItems.filter((i: any) => i.type === "assessment" && i.assessment_id).map((i: any) => i.assessment_id);
  const kinds: Record<string, string> = {};
  if (assessmentIds.length) {
    all<any>(`SELECT id, kind FROM assessments WHERE id IN (${assessmentIds.map(() => "?").join(",")})`, ...assessmentIds)
      .forEach((a: any) => { kinds[a.id] = a.kind; });
  }
  const groupOf = (sectionTitle: string, it: any) => {
    if (it.type === "assessment") return kinds[it.assessment_id] === "exam" ? "exam" : "submit";
    if (/امتحان|اختبار/.test(sectionTitle)) return "exam";
    if (/تطبيق|تمارين|واجب|حل/.test(sectionTitle)) return "practice";
    return "explain";
  };

  const lectureCount = tree.reduce((n: number, u: any) => n + u.lectures.length, 0);

  return (
    <div className="page crs">
      <header className="crs-head">
        <div className="crs-head-main">
          <span className="crs-eyebrow">
            {[meta?.subject_name, meta?.grade_name].filter(Boolean).join(" · ")}
          </span>
          <h1 className="crs-title">{course.title}</h1>
          <div className="crs-meta">
            <span>{teacher?.display_name ?? teacher?.full_name}</span>
            <span className="crs-dot">•</span>
            <span>{pl(lectureCount, "محاضرة واحدة", "محاضرتان", "محاضرات")}</span>
          </div>
        </div>
        <div className="crs-progress">
          <span className="crs-progress-num">{progress.percent}%</span>
          <Progress value={progress.percent} />
          <Link href="/app/student/courses" className="crs-back">كورساتي</Link>
        </div>
      </header>

      <div className="crs-units">
        {tree.map((unit: any, ui: number) => (
          <section key={unit.id} className="crs-unit">
            <div className="crs-unit-head">
              <h2>{unit.title}</h2>
              <span className="xs muted">{pl(unit.lectures.length, "محاضرة واحدة", "محاضرتان", "محاضرات")}</span>
            </div>
            <div className="crs-lectures">
              {unit.lectures.map((l: any, li: number) => {
                const grouped: Record<string, any[]> = { explain: [], practice: [], submit: [], exam: [] };
                l.sections.forEach((s: any) => {
                  s.items.forEach((it: any) => { grouped[groupOf(String(s.title ?? ""), it)].push({ ...it, section: s }); });
                });
                const itemCount = Object.values(grouped).reduce((n, arr) => n + arr.length, 0);
                return (
                  <details key={l.id} className="lec-acc">
                    <summary className="lec-acc-head">
                      <span className="lec-acc-num">{ui + 1}.{li + 1}</span>
                      <span className="lec-acc-text">
                        <span className="lec-acc-title">{l.title}</span>
                        {l.summary ? <span className="lec-acc-hint">{l.summary}</span> : null}
                      </span>
                      <span className="lec-acc-count">{pl(itemCount, "عنصر واحد", "عنصران", "عناصر")}</span>
                      <ChevronDown size={16} className="lec-acc-chev" />
                    </summary>
                    <div className="lec-acc-body">
                      {GROUP_ORDER.map((key) => {
                        const items = grouped[key];
                        if (!items.length) return null;
                        return (
                          <div key={key} className="grp">
                            <div className="grp-head">
                              <span className="grp-title">{GROUP_LABELS[key]}</span>
                              <span className="grp-count">{items.length}</span>
                            </div>
                            <div className="grp-items">
                              {items.map((it: any) => {
                                const rule = getRule(it.unlock_rule_id ?? it.section.unlock_rule_id);
                                const res = evaluateRule(rule, ctx, it.unlock_rule_id ? "item" : "section", it.unlock_rule_id ? it.id : it.section.id);
                                const done = ctx.completions.has(it.id);
                                const href = it.type === "assessment" ? `/app/student/assessments/${it.assessment_id}` : `/app/student/items/${it.id}`;
                                const Icon = itemIcon(it.type, key);
                                const dur = it.duration_sec ? `${Math.round(Number(it.duration_sec) / 60)} د` : null;
                                return (
                                  <details key={it.id} className={`itm ${done ? "is-done" : ""} ${res.locked ? "is-locked" : ""}`}>
                                    <summary className="itm-head">
                                      <span className="itm-ico"><Icon size={16} /></span>
                                      <span className="itm-main">
                                        <span className="itm-title">{it.title}</span>
                                        <span className="itm-sub">
                                          {itemKindLabel(it.type, key)}
                                          {dur ? <><Clock size={11} /> {dur}</> : null}
                                        </span>
                                      </span>
                                      {done ? <span className="itm-state ok"><Check size={13} /> تم</span> : null}
                                      {res.locked ? <Lock size={14} className="itm-lockico" /> : <ChevronDown size={15} className="itm-chev" />}
                                    </summary>
                                    <div className="itm-body">
                                      {res.locked ? (
                                        <p className="itm-lock"><Lock size={13} /> {res.reasons[0] ?? "البند ده مقفول لحد ما تخلّص اللي قبله."}</p>
                                      ) : (
                                        <Link href={href} className="btn btn-primary btn-sm">{actionLabel(it.type, key)}</Link>
                                      )}
                                    </div>
                                  </details>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <section className="crs-support" id="support">
        <div className="row between gap-8">
          <h3>الدعم</h3>
          <span className="pill">دعم الكورس</span>
        </div>
        {supportOpen ? (
          <>
            <p className="small muted" style={{ marginTop: 4 }}>
              {support?.reply_hours ? `مواعيد الرد: ${support.reply_hours}. ` : ""}
              {support?.reply_note ? support.reply_note : "ابعت سؤالك والمدرس هيرد عليك هنا."}
            </p>
            {support?.whatsapp ? (
              <a className="btn btn-outline btn-sm" href={`https://wa.me/20${String(support.whatsapp).replace(/^0+/, "")}`} target="_blank" rel="noreferrer">
                واتساب المدرس
              </a>
            ) : null}
            <form action={createTicketAction} className="form-grid-1" style={{ marginTop: 10 }}>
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
          {myTickets.map((t) => (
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
