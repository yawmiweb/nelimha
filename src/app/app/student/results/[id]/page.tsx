import { notFound, redirect } from "next/navigation";
import { Alert, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { attemptDetail } from "@/lib/assessment";
import { ResultView } from "@/components/ResultView";
import { SubmitButton } from "@/components/SubmitButton";
import { submitAppealAction } from "../../actions";
import { get } from "@/lib/db";

export default async function StudentResult({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ appeal?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/results/${id}`);
  const detail = attemptDetail(id);
  if (!detail) notFound();
  if (detail.attempt.student_user_id !== user.id) redirect("/app/student");
  if (detail.attempt.status === "in_progress") redirect(`/app/student/attempts/${id}`);
  const existingAppeal = get<any>(`SELECT * FROM assessment_appeals WHERE attempt_id = ? ORDER BY created_at DESC LIMIT 1`, id);

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="النتيجة والتحليل" sub={detail.assessment.title} />
      {sp.appeal ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم إرسال الاعتراض إلى المدرس.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {existingAppeal ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="info">اعتراضك: {existingAppeal.body} — الحالة: {existingAppeal.status === "open" ? "قيد المراجعة" : "تم الرد"}.</Alert>
        </div>
      ) : null}
      <ResultView
        detail={detail}
        viewer="student"
        appealForm={(qid) => (
          <details>
            <summary className="small muted" style={{ cursor: "pointer" }}>اعتراض على هذا السؤال</summary>
            <form action={submitAppealAction} className="form-grid-1" style={{ marginTop: 8 }}>
              <input type="hidden" name="attemptId" value={id} />
              <input type="hidden" name="questionId" value={qid} />
              <textarea className="textarea" name="body" placeholder="اكتب سبب الاعتراض بوضوح" required />
              <SubmitButton className="btn btn-outline btn-sm">إرسال الاعتراض</SubmitButton>
            </form>
          </details>
        )}
      />
    </div>
  );
}
