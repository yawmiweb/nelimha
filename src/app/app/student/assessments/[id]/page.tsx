import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight, Clock, FileText, ListChecks, RefreshCw, Target, Trophy } from "@/components/icons";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { canAccessCourseContent, getCourseRow, requireUser } from "@/lib/access";
import { getAssessment, getVersion, parseSettings, questionsOf } from "@/lib/assessment";
import { all } from "@/lib/db";
import { startAttemptAction } from "../../actions";
import { ar, countN, degreeText, fmtDateTime, label, pct } from "@/lib/format";
import { whenLabel } from "@/lib/when";
import { attemptGate } from "@/lib/attempt-gate";
import { PhotoTrial } from "./PhotoTrial";

/**
 * صفحة التقييم للطالب: كل اللي محتاجه يعرفه قبل ما يبدأ في مكان واحد.
 * الأرقام فوق (أسئلة، درجة، وقت، محاولات)، وتحتها زرار واحد واضح، وبعده
 * محاولاته، وقواعد قصيرة مش مكرّرة. الصفحة كلها بالمصري زي باقي المنصة.
 */
// جملة نوع الأسئلة بتتولّد من الأسئلة نفسها (العدد ونوع الإجابة)،
// عشان ما تخالفش المربعات اللي تحتها ولا تدّعي نوع إجابة مش موجود.
function answerMix(questions: { type?: string; source_kind?: string }[]) {
  const written = questions.filter((q) => q.type === "manual").length;
  const choices = questions.length - written;
  const parts: string[] = [];
  if (choices > 0) parts.push(`${countN(choices, "question")} اختيار من متعدد`);
  if (written > 0) parts.push(`${countN(written, "question")} ${written === 1 ? "مكتوب" : "مكتوبة"}`);
  const inPages = questions.length > 0 && questions.every((q) => q.source_kind === "pdf_page");
  return `${parts.join(" و")}${inPages ? "، كل سؤال في صفحة من الملف" : ""}.`;
}

export default async function AssessmentIntro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/assessments/${id}`);
  const assessment = getAssessment(id);
  if (!assessment) notFound();
  const course = getCourseRow(assessment.course_id);
  if (!course || !canAccessCourseContent(user, course)) redirect(`/app/student/subscribe/${assessment.course_id}`);
  const version = getVersion(assessment.current_version_id);
  const settings = parseSettings(version?.settings_json);
  const questions = questionsOf(assessment.current_version_id);
  const attempts = all<any>(`SELECT * FROM assessment_attempts WHERE assessment_id = ? AND student_user_id = ? ORDER BY attempt_no`, id, user.id);
  const inProgress = attempts.find((a) => a.status === "in_progress");
  const graded = attempts.filter((a) => a.status !== "in_progress");
  const last = graded.length ? graded[graded.length - 1] : null;
  const fullMark = questions.reduce((n, q) => n + q.points, 0);
  const hasWritten = questions.some((q) => q.type === "manual");
  // نفس القرار اللي السيرفر بياخده، الزرار مبيبقاش شغال لحاجة هتُرفض.
  const gate = attemptGate(settings, attempts.length, assessment.status);
  const canStart = gate.canStart;

  const scoreWhen = settings.show_score === "immediate"
    ? "درجتك بتظهر أول ما تسلّم."
    : settings.show_score === "scheduled" && settings.result_at
      ? `درجتك بتظهر ${whenLabel(settings.result_at)}.`
      : "درجتك بتظهر بعد ما المدرس يصحّح.";

  return (
    <div className="page stack gap-16">
      <div className="row between wrap gap-8">
        <div className="stack gap-2">
          <Link href={`/app/student/courses/${course.id}`} className="xs muted row gap-4"><ChevronRight size={13} /> {course.title}</Link>
          <h1 className="page-title">{assessment.title}</h1>
          <span className="small muted">{label(assessment.kind)}</span>
        </div>
        <Link href={`/app/student/courses/${course.id}`} className="btn btn-outline btn-sm">الكورس</Link>
      </div>

      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}
      {assessment.status !== "published" ? <Alert tone="warn">التقييم ده مش منشور دلوقتي.</Alert> : null}

      <div className={`asm-grid${hasWritten ? "" : " asm-grid-solo"}`}>
        <div className="stack gap-16">
          <section className="card card-pad stack gap-14">
            {assessment.description ? <p className="small muted" style={{ margin: 0 }}>{assessment.description}</p> : null}
            {/* سطر نوع الأسئلة بيتولّد من الأسئلة نفسها: العدد ونوع الإجابة، عشان ما يخالفش الأرقام اللي تحته. */}
            <p className="asm-mix"><ListChecks size={14} /> {answerMix(questions)}</p>

            <div className="asm-stats">
              <div className="asm-stat"><span className="asm-stat-k"><FileText size={14} /> الأسئلة</span><span className="asm-stat-v">{ar(questions.length)}</span></div>
              <div className="asm-stat"><span className="asm-stat-k"><Trophy size={14} /> الدرجة الكاملة</span><span className="asm-stat-v">{ar(fullMark)}</span></div>
              <div className="asm-stat"><span className="asm-stat-k"><Clock size={14} /> الوقت</span><span className="asm-stat-v">{settings.time_limit_min ? countN(settings.time_limit_min, "minute") : "من غير حد"}</span></div>
              <div className="asm-stat"><span className="asm-stat-k"><Target size={14} /> محاولاتك</span><span className="asm-stat-v">{ar(attempts.length)} من {ar(settings.attempts_allowed)}</span></div>
            </div>

            <div className="asm-cta">
              {inProgress ? (
                <Link href={`/app/student/attempts/${inProgress.id}`} className="btn btn-primary btn-lg">كمّل اللي بدأته</Link>
              ) : canStart ? (
                <form action={startAttemptAction}>
                  <input type="hidden" name="assessmentId" value={assessment.id} />
                  <SubmitButton className="btn btn-primary btn-lg" pendingText="بيتجهّز…">ابدأ الآن</SubmitButton>
                </form>
              ) : (
                <button type="button" className="btn btn-primary btn-lg" disabled>ابدأ الآن</button>
              )}
              {!inProgress && !canStart ? <span className="small muted">{gate.reason ?? "مش متاح للحل دلوقتي."}</span> : null}
              {last ? (
                <Link href={`/app/student/results/${last.id}`} className="btn btn-outline btn-lg">
                  <RefreshCw size={16} /> نتيجة آخر محاولة: {degreeText(last.score, last.max_score, false)}
                </Link>
              ) : null}
            </div>

            <div className="asm-rules">
              <span className="xs muted">إجاباتك بتتحفظ لوحدها وانت بتحل، فلو النت قطع مش هتضيع.</span>
              <span className="xs muted">التسليم نهائي: بعد ما تسلّم مش هتقدر تعدّل في المحاولة دي.</span>
              <span className="xs muted">{scoreWhen} النجاح من {pct(settings.pass_percent)}.</span>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3>محاولاتك</h3>
              <span className="xs muted">{attempts.length ? countN(attempts.length, "attempt") : "لسه مبدأنش"}</span>
            </div>
            {attempts.length === 0 ? (
              <div className="card-body"><p className="small muted" style={{ margin: 0 }}>لسه مبدأنش التقييم ده. أول ما تدوس «ابدأ الآن» هتلاقي محاولتك هنا.</p></div>
            ) : (
              <div className="table-wrap" style={{ border: 0 }}>
                <table className="table asm-table">
                  <thead>
                    <tr><th>المحاولة</th><th>الحالة</th><th>الدرجة</th><th>الوقت</th><th></th></tr>
                  </thead>
                  <tbody>
                    {attempts.map((a) => (
                      <tr key={a.id}>
                        <td className="strong">محاولة {ar(a.attempt_no)}</td>
                        <td><StatusBadge value={a.status} /></td>
                        <td className="small">{a.status === "in_progress" ? "لسه بتحل" : degreeText(a.score, a.max_score, false)}</td>
                        <td className="xs muted">{fmtDateTime(a.submitted_at ?? a.started_at)}</td>
                        <td style={{ textAlign: "end" }}>
                          <Link href={a.status === "in_progress" ? `/app/student/attempts/${a.id}` : `/app/student/results/${a.id}`} className="btn btn-outline btn-sm">
                            {a.status === "in_progress" ? "كمّل" : "النتيجة"}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* كارت رفع الصورة بيظهر بس لما يكون فيه سؤال إجابته مكتوبة فعلاً. */}
        {hasWritten ? (
          <aside className="stack gap-16">
            <PhotoTrial />
          </aside>
        ) : null}
      </div>
    </div>
  );
}
