import Link from "next/link";
import { resultVisibility } from "@/lib/result-visibility";
import { whenDeadline, whenLabel } from "@/lib/when";
import { CheckCircle2, XCircle, MinusCircle, Clock } from "@/components/icons";
import { fmtDateTime, ar, pct, keyAr, degreeText } from "@/lib/format";
import { StatusBadge } from "./ui";
import { Stem } from "./Stem";


export function ResultView({ detail, viewer, appealForm }: { detail: any; viewer: "student" | "parent"; appealForm?: (qid: string) => React.ReactNode }) {
  const { attempt, assessment, settings, questions, manualGrades } = detail;
  const percent = attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0;
  const passed = percent >= settings.pass_percent;
  const { showScore, showAnalysis, hint } = resultVisibility(settings, attempt.status);
  // المقالي بيتحسب «بانتظار التصحيح» بس لو الطالب كتب أو رفع صورة. المقالي الفاضي «لم تجب» ودرجته صفر.
  const hasEssay = (q: any) => !!q.requires_manual && ((q.selected?.length ?? 0) > 0 || (q.answer_images?.length ?? 0) > 0);
  const pendingManual = (questions as any[]).filter((q) => hasEssay(q) && q.awarded_points == null).length;
  const pendingPoints = (questions as any[]).filter((q) => hasEssay(q) && q.awarded_points == null).reduce((sum, q) => sum + Number(q.points ?? 0), 0);
  const gradedMax = Number(attempt.max_score ?? 0) - pendingPoints;
  const scoreHint = showScore ? `${pct(percent)} · ${passed ? "ناجح" : "يحتاج مراجعة"}` : (hint ?? "النتيجة قيد التصحيح");

  return (
    <div className="stack gap-16">
      <div className="card card-pad res-hero" style={{ background: "var(--card)", border: "1px solid color-mix(in srgb, var(--role, var(--primary)) 34%, var(--line))", boxShadow: "0 8px 22px rgba(28,20,60,.06)" }}>
        <div className="row between wrap gap-12">
          <div>
            <span className="badge" style={{ background: "color-mix(in srgb, var(--role, var(--primary)) 12%, transparent)", color: "var(--role, var(--primary))" }}>{assessment.kind === "exam" ? "امتحان" : assessment.kind === "homework" ? "واجب" : "تدريب"}</span>
            <h2 style={{ marginTop: 8 }}>{assessment.title}</h2>
            <p className="small muted" style={{ marginTop: 4 }}>{fmtDateTime(attempt.submitted_at ?? attempt.started_at)} · محاولة {ar(attempt.attempt_no)}</p>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "2.4rem", fontWeight: 900, lineHeight: 1, color: "var(--role, var(--primary))" }}>
              {showScore
                ? (pendingManual > 0 ? <span style={{ fontSize: "1.5rem" }}>قيد التصحيح</span> : <span>{degreeText(attempt.score, attempt.max_score, false)}</span>)
                : "غير محدد"}
              <div className="xs muted" style={{ marginTop: 4 }}>
                {ar((questions as any[]).length)} أسئلة · الدرجة من {ar(attempt.max_score)}
              </div>
            </div>
            <div style={{ marginTop: 6 }}>
              {pendingManual > 0
                ? <span className="badge badge-warn">الدرجة النهائية بعد ما المدرس يصحح · حتى الآن {degreeText(attempt.score, gradedMax, false)}</span>
                : showScore
                  ? <span className={`badge ${passed ? "badge-success" : "badge-warn"}`}>{pct(percent)} · {passed ? "ناجح" : "يحتاج مراجعة"}</span>
                  : <span className="small muted">{scoreHint}</span>}
            </div>
          </div>
        </div>
        <div className="row gap-12 wrap small muted" style={{ marginTop: 14 }}>
          {showAnalysis ? (
            <>
              <span className="row gap-6"><CheckCircle2 size={15} /> {ar(attempt.correct_count)} صحيحة</span>
              <span className="row gap-6"><XCircle size={15} /> {ar(attempt.wrong_count)} خطأ</span>
              <span className="row gap-6"><MinusCircle size={15} /> {ar(attempt.unanswered_count)} لم تجب</span>
              {pendingManual > 0 ? <span className="row gap-6"><Clock size={15} /> {ar(pendingManual)} بانتظار تصحيح المدرس</span> : null}
            </>
          ) : null}
          {attempt.is_late ? <span className="badge badge-warn">{attempt.late_reason === "network" ? "تسليم متأخر · النت اتقطع (حسب الجهاز)" : "تسليم متأخر"}</span> : null}
        </div>
      </div>

      <div className="row between wrap gap-8">
        <h3>{showAnalysis ? "تحليل الأسئلة" : "النتيجة"}</h3>
        <StatusBadge value={attempt.status} />
      </div>

      {!showAnalysis ? (
        <div className="card card-pad">
          <p className="small muted">
            {hint && hint.startsWith("النتيجة هتظهر")
              ? "تحليل الأسئلة هيتاح مع ظهور النتيجة."
              : "تحليل الأسئلة هيتاح بعد ما التصحيح يخلص."}
          </p>
        </div>
      ) : null}

      {showAnalysis ? questions.map((q: any, i: number) => {
        // السؤال المقالي بيتصحح بإيد المدرس، فمينفعش يتحسب صح ولا خطأ ولا يتعرض مفتاح إجابة.
        const manual = !!q.requires_manual;
        const correct = q.is_correct === 1;
        const unanswered = q.selected.length === 0;
        return (
          <div key={q.id} className="card">
            <div className="card-head">
              <span className="row gap-8">
                <span className="badge">سؤال {q.shown_no ?? q.position}</span>
                {manual
                  ? (!hasEssay(q)
                      ? <span className="badge badge-warn">لم تجب</span>
                      : <span className={`badge ${q.awarded_points == null ? "badge-warn" : "badge-success"}`}>{q.awarded_points == null ? "بانتظار تصحيح المدرس" : "مصححة"}</span>)
                  : unanswered ? <span className="badge badge-warn">لم تجب</span> : correct ? <span className="badge badge-success">صحيحة</span> : <span className="badge badge-danger">خطأ</span>}
              </span>
              <span className="xs muted">{q.requires_manual && !hasEssay(q) ? `${ar(q.points)} درجة · لم تجب` : q.requires_manual && q.awarded_points == null ? `${ar(q.points)} درجة بانتظار التصحيح` : degreeText(q.awarded_points, q.points)}</span>
            </div>
            <div className="card-body stack gap-12">
              {q.pages?.length ? (
                <div style={{ maxWidth: 520, border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
                  <img src={`/api/files/${q.pages[0].asset_id}`} alt={`سؤال ${ar(q.shown_no ?? q.position)}`} style={{ width: "100%", display: "block" }} />
                </div>
              ) : <p className="strong"><Stem text={q.stem_text} /></p>}
              {manual ? (
                <div className="stack gap-6">
                  <span className="small muted">إجابتك المكتوبة:</span>
                  {q.selected.length
                    ? <p className="small" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{String(q.selected[0])}</p>
                    : <span className="badge">لم تكتب إجابة</span>}
                  {q.answer_images?.length ? (
                    <div className="answer-thumbs">
                      {(q.answer_images as string[]).map((assetId, k) => (
                        <a key={assetId} className="answer-thumb" href={`/api/files/${assetId}`} target="_blank" rel="noopener">
                          <img src={`/api/files/${assetId}`} alt={`صورة ${ar(k + 1)} من الإجابة`} />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="row gap-8 wrap">
                  <span className="small muted">إجابتك:</span>
                  {q.selected.length ? q.selected.map((s: string) => (
                    <span key={s} className={`badge ${correct ? "badge-success" : "badge-danger"}`}>{keyAr(s)}</span>
                  )) : <span className="badge">لم تجب</span>}
                  {q.correct_key ? (
                    <>
                      <span className="small muted" style={{ marginInlineStart: 12 }}>الصحيحة:</span>
                      <span className="badge badge-success">{keyAr(String(q.correct_key))}</span>
                    </>
                  ) : <span className="xs muted">(الإجابة الصحيحة مخفية حسب إعداد المدرس)</span>}
                </div>
              )}
              {q.explanation ? <p className="small muted">شرح المدرس: {q.explanation}</p> : null}
              {viewer === "student" && appealForm ? <div>{appealForm(q.id)}</div> : null}
            </div>
          </div>
        );
      }) : null}


      {manualGrades && manualGrades.length > 0 ? (
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: "1rem" }}>درجات التصحيح اليدوي</h3>
          <div className="stack gap-8">
            {manualGrades.map((g: any) => (
              <div key={g.id} className="row between gap-8" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
                <span className="small">
                  سؤال {ar(g.position ?? 0)}
                  {g.note ? <span className="xs muted" style={{ display: "block" }}>{g.note}</span> : null}
                </span>
                <span className="small strong">{ar(Number(g.awarded_points ?? 0))} من {ar(Number(g.points ?? 0))}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="card card-pad">
        <div className="row between wrap gap-8">
          <span className="small muted">نسخة التقييم محفوظة كما كانت وقت الحل، أي تعديل من المدرس لا يغيّر هذه المحاولة.</span>
          <Link href={viewer === "student" ? "/app/student/results" : "/app/parent"} className="btn btn-outline btn-sm">رجوع</Link>
        </div>
      </div>
    </div>
  );
}
