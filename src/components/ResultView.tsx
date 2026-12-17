import Link from "next/link";
import { CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import { fmtDateTime, ar, pct } from "@/lib/format";
import { StatusBadge } from "./ui";

const AR_LETTER: Record<string, string> = { a: "أ", b: "ب", c: "ج", d: "د", e: "هـ" };

export function ResultView({ detail, viewer, appealForm }: { detail: any; viewer: "student" | "parent"; appealForm?: (qid: string) => React.ReactNode }) {
  const { attempt, assessment, settings, questions } = detail;
  const percent = attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0;
  const passed = percent >= settings.pass_percent;
  const scoreMode = settings.show_score ?? "immediate";
  const resultAt = settings.result_at ? new Date(settings.result_at) : null;
  const scheduledReady = scoreMode === "scheduled" && !!resultAt && Date.now() >= resultAt.getTime();
  const showScore = scoreMode === "immediate"
    || (scoreMode === "after_grading" && attempt.status === "graded")
    || scheduledReady;
  const showAnalysis = settings.show_answers !== false && showScore;
  const scoreHint = showScore
    ? `${pct(percent)} · ${passed ? "ناجح" : "يحتاج مراجعة"}`
    : scoreMode === "scheduled" && resultAt
      ? `النتيجة هتظهر ${fmtDateTime(resultAt.toISOString())}`
      : "النتيجة قيد التصحيح";

  return (
    <div className="stack gap-16">
      <div className="card card-pad" style={{ background: !showScore ? "linear-gradient(135deg,#4c4463,#6b6285)" : passed ? "linear-gradient(135deg,#6a3fd6,#8859FF)" : "linear-gradient(135deg,#7a3b12,#b06a25)", color: "#fff", border: 0 }}>
        <div className="row between wrap gap-12">
          <div>
            <span className="badge" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }}>{assessment.kind === "exam" ? "امتحان" : assessment.kind === "homework" ? "واجب" : "تدريب"}</span>
            <h2 style={{ color: "#fff", marginTop: 8 }}>{assessment.title}</h2>
            <p className="small" style={{ opacity: .9, marginTop: 4 }}>{fmtDateTime(attempt.submitted_at ?? attempt.started_at)} · محاولة {ar(attempt.attempt_no)}</p>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "2.4rem", fontWeight: 900, lineHeight: 1 }}>
              {showScore ? <span dir="ltr">{`${ar(Math.round(attempt.score))} / ${ar(Math.round(attempt.max_score))}`}</span> : "—"}
            </div>
            <div className="small" style={{ opacity: .9 }}>{scoreHint}</div>
          </div>
        </div>
        <div className="row gap-12 wrap small" style={{ marginTop: 14, opacity: .95 }}>
          {showAnalysis ? (
            <>
              <span className="row gap-6"><CheckCircle2 size={15} /> {ar(attempt.correct_count)} صحيحة</span>
              <span className="row gap-6"><XCircle size={15} /> {ar(attempt.wrong_count)} خطأ</span>
              <span className="row gap-6"><MinusCircle size={15} /> {ar(attempt.unanswered_count)} بدون إجابة</span>
            </>
          ) : null}
          {attempt.is_late ? <span className="badge badge-warn">تسليم متأخر</span> : null}
        </div>
      </div>

      <div className="row between wrap gap-8">
        <h3>{showAnalysis ? "تحليل الأسئلة" : "النتيجة"}</h3>
        <StatusBadge value={attempt.status} />
      </div>

      {!showAnalysis ? (
        <div className="card card-pad">
          <p className="small muted">
            {scoreMode === "scheduled" && resultAt
              ? "تحليل الأسئلة هيتاح مع ظهور النتيجة."
              : "تحليل الأسئلة هيتاح بعد ما التصحيح يخلص."}
          </p>
        </div>
      ) : null}

      {showAnalysis ? questions.map((q: any, i: number) => {
        const correct = q.is_correct === 1;
        const unanswered = q.selected.length === 0;
        return (
          <div key={q.id} className="card">
            <div className="card-head">
              <span className="row gap-8">
                <span className="badge">سؤال {q.shown_no ?? q.position}</span>
                {unanswered ? <span className="badge badge-warn">بدون إجابة</span> : correct ? <span className="badge badge-success">صحيحة</span> : <span className="badge badge-danger">خطأ</span>}
              </span>
              <span className="xs muted">{ar(q.awarded_points ?? 0)} / {ar(q.points)} درجة</span>
            </div>
            <div className="card-body stack gap-12">
              {q.pages?.length ? (
                <div style={{ maxWidth: 520, border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
                  <img src={`/api/files/${q.pages[0].asset_id}`} alt={`سؤال ${ar(q.shown_no ?? q.position)}`} style={{ width: "100%", display: "block" }} />
                </div>
              ) : <p className="strong">{q.stem_text}</p>}
              <div className="row gap-8 wrap">
                <span className="small muted">إجابتك:</span>
                {q.selected.length ? q.selected.map((s: string) => (
                  <span key={s} className={`badge ${correct ? "badge-success" : "badge-danger"}`}>{AR_LETTER[s.toLowerCase()] ?? s.toUpperCase()}</span>
                )) : <span className="badge">لم تُجب</span>}
                {true ? (
                  <>
                    <span className="small muted" style={{ marginInlineStart: 12 }}>الصحيحة:</span>
                    <span className="badge badge-success">{q.correct_key ? (AR_LETTER[String(q.correct_key).toLowerCase()] ?? String(q.correct_key).toUpperCase()) : "—"}</span>
                  </>
                ) : <span className="xs muted">(الإجابة الصحيحة مخفية حسب إعداد المدرس)</span>}
              </div>
              {q.explanation ? <p className="small muted">شرح المدرس: {q.explanation}</p> : null}
              {viewer === "student" && appealForm ? <div>{appealForm(q.id)}</div> : null}
            </div>
          </div>
        );
      }) : null}

      <div className="card card-pad">
        <div className="row between wrap gap-8">
          <span className="small muted">نسخة التقييم محفوظة كما كانت وقت الحل — أي تعديل من المدرس لا يغيّر هذه المحاولة.</span>
          <Link href={viewer === "student" ? "/app/student/results" : "/app/parent"} className="btn btn-outline btn-sm">رجوع</Link>
        </div>
      </div>
    </div>
  );
}
