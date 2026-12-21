import Link from "next/link";
import { ImagePreview } from "@/components/ImagePreview";
import { notFound, redirect } from "next/navigation";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { coursePermissions, getCourseRow, requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { getAssessment, questionsOf } from "@/lib/assessment";
import { manualGradeAction } from "../../../actions";
import { countN, fmtDateTime } from "@/lib/format";
import { ClipboardList } from "@/components/icons";
import { ar, degreeText } from "@/lib/format";

export default async function AttemptsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireTeacherArea(`/app/teacher/assessments/${id}/attempts`, ["teacher", "teacher_team", "admin", "academy"]);
  const assessment = getAssessment(id);
  if (!assessment) notFound();
  const course = getCourseRow(assessment.course_id);
  if (!course) notFound();
  if (!coursePermissions(user, course).canGrade) redirect(`/app/teacher/courses/${course.id}`);
  const attempts = all<any>(
    `SELECT at.*, u.full_name FROM assessment_attempts at JOIN users u ON u.id = at.student_user_id
     WHERE at.assessment_id = ? ORDER BY at.started_at DESC`, id
  );
  const manualQuestions = questionsOf(assessment.current_version_id).filter((q) => q.requires_manual);
  const appeals = all<any>(
    `SELECT ap.*, u.full_name, q.position FROM assessment_appeals ap JOIN users u ON u.id = ap.student_user_id
     LEFT JOIN assessment_questions q ON q.id = ap.question_id
     JOIN assessment_attempts at ON at.id = ap.attempt_id WHERE at.assessment_id = ? ORDER BY ap.created_at DESC`, id
  );

  return (
    <div className="page">
      <PageHead title={`محاولات: ${assessment.title}`} sub={countN(attempts.length, "attempt")} actions={<Link href={`/app/teacher/assessments/${id}`} className="btn btn-outline btn-sm">محرر التقييم</Link>} />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم حفظ التصحيح.</Alert></div> : null}
      {attempts.length === 0 ? <div className="card"><Empty title="لا محاولات بعد" icon={<ClipboardList size={20} />} /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الطالب</th><th>المحاولة</th><th>التسليم</th><th>الدرجة</th><th>صح / خطأ / فراغ</th><th>الحالة</th><th>التفاصيل</th></tr></thead>
            <tbody>
              {attempts.map((a) => (
                <tr key={a.id}>
                  <td className="strong">{a.full_name}</td>
                  <td>{a.attempt_no}</td>
                  <td className="small muted">{fmtDateTime(a.submitted_at ?? a.started_at)}</td>
                  <td className="strong">{a.status === "in_progress" ? "غير محدد" : <span>{degreeText(a.score, a.max_score, false)}</span>}</td>
                  <td className="small">{a.correct_count ?? 0} صح · {a.wrong_count ?? 0} خطأ · {a.unanswered_count ?? 0} فراغ</td>
                  <td><StatusBadge value={a.status} /></td>
                  <td className="small"><Link href={`/app/teacher/assessments/${id}/attempts/${a.id}`} className="link-quiet">تفاصيل المحاولة</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {manualQuestions.length > 0 && attempts.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h3>تصحيح يدوي للأسئلة المقالية</h3></div>
          <div className="card-body stack gap-12">
            {attempts.filter((a) => a.status === "submitted").map((a) => (
              <div key={a.id} className="soft-panel stack gap-8">
                <div className="row between"><span className="small strong">{a.full_name}</span><span className="xs muted">المحاولة {ar(a.attempt_no ?? 0)}</span></div>
                {manualQuestions.map((q) => {
                  const ans = get<any>(`SELECT * FROM student_answers WHERE attempt_id = ? AND question_id = ?`, a.id, q.id);
                  const extra = get<any>(`SELECT COUNT(*) AS c FROM student_answer_images WHERE attempt_id = ? AND question_id = ?`, a.id, q.id)?.c ?? 0;
                  let writtenText = "";
                  try { const arr = JSON.parse(ans?.selected_json ?? "[]"); if (Array.isArray(arr) && arr.length === 1 && String(arr[0]).length > 1) writtenText = String(arr[0]); } catch { writtenText = ""; }
                  return (
                    <form key={q.id} action={manualGradeAction} className="row gap-6 wrap" style={{ alignItems: "end" }}>
                      <input type="hidden" name="attemptId" value={a.id} />
                      <input type="hidden" name="questionId" value={q.id} />
                      <span className="small strong">سؤال {ar(q.position)}</span>
                      {ans?.answer_asset_id ? (
                        <span className="row gap-6" style={{ alignItems: "center" }}>
                          <ImagePreview src={`/api/files/${ans.answer_asset_id}`} />
                          {Number(extra) > 1 ? <a className="xs link-quiet" href={`/app/teacher/assessments/${id}/attempts/${a.id}`}>+{ar(Number(extra) - 1)} صورة</a> : null}
                        </span>
                      ) : writtenText ? null : (
                        <span className="xs muted">الطالب مرفعش صورة</span>
                      )}
                      {writtenText ? (
                        <span className="small soft-panel" style={{ maxWidth: 340, whiteSpace: "pre-wrap", padding: "6px 10px" }}>{writtenText}</span>
                      ) : null}
                      <label className="field"><span className="label">الدرجة (من {q.points})</span><input className="input" type="number" name="points" min={0} max={q.points} defaultValue={ans?.awarded_points ?? 0} style={{ width: 90 }} /></label>
                      <SubmitButton className="btn btn-outline btn-sm">حفظ الدرجة</SubmitButton>
                    </form>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {appeals.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h3>الاعتراضات</h3><span className="xs muted">{ar(appeals.length)}</span></div>
          <div className="card-body stack gap-8">
            {appeals.map((ap) => (
              <div key={ap.id} className="soft-panel">
                <div className="row between"><span className="small strong">{ap.full_name} · سؤال {ap.position ?? "غير محدد"}</span><StatusBadge value={ap.status} /></div>
                <p className="small muted" style={{ marginTop: 4 }}>{ap.body}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
