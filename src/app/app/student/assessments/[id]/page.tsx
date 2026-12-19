import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, ClipboardList, Clock, RefreshCw, Trophy } from "lucide-react";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { canAccessCourseContent, getCourseRow, requireUser } from "@/lib/access";
import { getAssessment, getVersion, parseSettings, questionsOf } from "@/lib/assessment";
import { all } from "@/lib/db";
import { startAttemptAction } from "../../actions";
import { fmtDateTime, label, pct, countN } from "@/lib/format";
import { ar, degreeText, ofPair } from "@/lib/format";
import { whenLabel } from "@/lib/when";
import { attemptGate } from "@/lib/attempt-gate";
import { PhotoTrial } from "./PhotoTrial";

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
  // نفس القرار اللي السيرفر بياخده — الزرار مبيبقاش شغال لحاجة هتُرفض.
  const gate = attemptGate(settings, attempts.length, assessment.status);
  const canStart = gate.canStart;

  return (
    <div className="page">
      <PageHead title={assessment.title} sub={`${course.title} · ${label(assessment.kind)}`} actions={<Link href={`/app/student/courses/${course.id}`} className="btn btn-outline btn-sm">الكورس</Link>} />
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {assessment.status !== "published" ? <div style={{ marginBottom: 14 }}><Alert tone="warn">هذا التقييم غير منشور حاليًا.</Alert></div> : null}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack gap-16">
        <div className="card card-pad stack gap-12">
          <p className="muted small">{assessment.description}</p>
          <div className="grid-kpi">
            {([
              ["عدد الأسئلة", ar(questions.length), "عدد أسئلة التقييم في النسخة المنشورة."],
              ["الدرجة الكاملة", ar(questions.reduce((n, q) => n + q.points, 0)), "مجموع درجات كل الأسئلة."],
              ["المحاولات", ofPair(ar(attempts.length), ar(settings.attempts_allowed)), "المحاولات اللي استخدمتها من المسموح."],
              ["النجاح", pct(settings.pass_percent), "النسبة اللي لازم توصلها عشان التقييم يتحسب ناجح."],
              ["الوقت", settings.time_limit_min ? countN(settings.time_limit_min, "minute") : "بدون حد", "المدة المتاحة للحل من لحظة البدء."],
              ["ظهور النتيجة", settings.show_score === "immediate" ? "فورًا" : settings.show_score === "scheduled" && settings.result_at ? whenLabel(settings.result_at) : "بعد التصحيح", "إمتى هتقدر تشوف درجتك."],
            ] as [string, string, string][]).map(([labelText, value, hint]) => (
              <div className="soft-panel" key={labelText} title={hint}>
                <div className="xs muted row gap-6">{labelText} <span aria-hidden="true" className="badge" style={{ fontSize: ".65rem", padding: "0 4px" }}>؟</span></div>
                <div className="strong">{value}</div>
              </div>
            ))}
          </div>
          <div className="row gap-8 wrap" style={{ marginTop: 6 }}>
            {inProgress ? (
              <Link href={`/app/student/attempts/${inProgress.id}`} className="btn btn-primary btn-lg">متابعة الحل</Link>
            ) : canStart ? (
              <form action={startAttemptAction}>
                <input type="hidden" name="assessmentId" value={assessment.id} />
                <SubmitButton className="btn btn-primary btn-lg" pendingText="جارٍ التجهيز…">ابدأ الآن</SubmitButton>
              </form>
            ) : (
              <span className="stack gap-6">
                <button type="button" className="btn btn-primary btn-lg" disabled aria-describedby="start-blocked">ابدأ الآن</button>
                <span id="start-blocked" className="xs muted">
                  {gate.reason ?? "مش متاح للحل دلوقتي."}
                </span>
              </span>
            )}
            {graded.length > 0 ? (
              <Link href={`/app/student/results/${graded[graded.length - 1].id}`} className="btn btn-outline btn-lg">
                <RefreshCw size={16} /> نتيجة آخر محاولة
              </Link>
            ) : null}
          </div>
          <p className="xs muted">إجاباتك تُحفظ تلقائيًا أثناء الحل. بعد التسليم تُثبَّت المحاولة على نسخة التقييم الحالية.</p>
        </div>

        <div className="card">
          <div className="card-head"><h3>محاولاتك</h3></div>
          <div className="card-body stack gap-8">
            {attempts.length === 0 ? <p className="small muted">لم تبدأ أي محاولة بعد.</p> : attempts.map((a) => (
              <div key={a.id} className="soft-panel row between gap-8">
                <span>
                  <div className="small strong">محاولة {a.attempt_no}</div>
                  <div className="xs muted">{fmtDateTime(a.submitted_at ?? a.started_at)}</div>
                </span>
                <span className="row gap-6">
                  <StatusBadge value={a.status} />
                  {a.status === "in_progress"
                    ? <Link href={`/app/student/attempts/${a.id}`} className="btn btn-ghost btn-sm">متابعة</Link>
                    : <Link href={`/app/student/results/${a.id}`} className="btn btn-ghost btn-sm"><span>{degreeText(a.score, a.max_score, false)}</span></Link>}
                </span>
              </div>
            ))}
          </div>
        </div>
        </div>

        <div className="stack gap-16">
          <section className="card">
            <div className="card-head"><h3>قواعد الامتحان</h3></div>
            <div className="card-body stack gap-8">
              {([
                `الامتحان ${countN(questions.length, "question")}، والدرجة الكاملة ${ar(questions.reduce((n, q) => n + q.points, 0))}.`,
                settings.time_limit_min
                  ? `الوقت ${countN(settings.time_limit_min, "minute")} بتبدأ من أول ما تدوس «ابدأ الآن»، ولو الوقت خلص بيتسلّم اللي كتبته لوحده.`
                  : "مفيش حد زمني — خد وقتك، والتسليم بإيدك.",
                `المسموح ${countN(settings.attempts_allowed, "attempt")}، واستخدمت ${ofPair(ar(attempts.length), ar(settings.attempts_allowed))}.`,
                settings.show_score === "immediate"
                  ? "درجتك بتظهر فور التسليم."
                  : settings.show_score === "scheduled" && settings.result_at
                    ? `النتيجة بتظهر ${whenLabel(settings.result_at)}.`
                    : "الدرجة بتظهر بعد التصحيح.",
                "إجاباتك بتتحفظ تلقائيًا وانت بتحل، فلو النت قطع مش هتضيع.",
                "التسليم نهائي: بعد ما تسلّم مش هتقدر تعدّل إجاباتك في المحاولة دي.",
              ]).map((rule, i) => (
                <div key={i} className="row gap-8" style={{ alignItems: "flex-start" }}>
                  <span className="badge" style={{ flex: "0 0 auto" }}>{ar(i + 1)}</span>
                  <span className="small">{rule}</span>
                </div>
              ))}
            </div>
          </section>
          <PhotoTrial />
        </div>

      </div>
    </div>
  );
}
