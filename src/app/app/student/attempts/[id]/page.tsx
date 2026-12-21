import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { attemptDetail } from "@/lib/assessment";
import { SolveClient } from "@/components/SolveClient";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/student/attempts/${id}`);
  const detail = attemptDetail(id);
  if (!detail) notFound();
  if (detail.attempt.student_user_id !== user.id) redirect("/app/student");
  if (detail.attempt.status !== "in_progress") redirect(`/app/student/results/${id}`);

  const questions = detail.questions.map((q: any) => ({
    id: q.id, position: q.position, type: q.type,
    options: (() => { try { return JSON.parse(q.options_json); } catch { return ["أ", "ب", "ج", "د"]; } })(),
    pages: q.pages.map((p: any) => ({ assetId: p.asset_id })),
    stem: q.stem_text, points: q.points, selected: q.selected,
    manual: !!q.requires_manual, answerAssetId: q.answer_asset_id ?? null, answerText: q.answer_text ?? null,
    answerImages: (q.answer_images ?? []).map((r: any) => r.asset_id as string), shownNo: q.shown_no,
  }));

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <SolveClient
        attemptId={id}
        title={detail.assessment.title}
        template={detail.assessment.template_key ?? "classic"}
        kind={(detail.assessment as any).kind ?? "homework"}
        questions={questions}
        startedAt={detail.attempt.started_at}
        timeLimitMin={detail.settings.time_limit_min}
      />
    </div>
  );
}
