import { notFound } from "next/navigation";
import { PageHead, StatusBadge } from "@/components/ui";
import { BackLink } from "@/components/BackLink";
import { requireRoles } from "@/lib/access";
import { attemptDetail } from "@/lib/assessment";
import { get } from "@/lib/db";
import { ar, fmtDateTime, pct, keyAr } from "@/lib/format";

/** تفاصيل محاولة من ناحية المدرس: كل سؤال، إجابة الطالب، والمفتاح. */
export default async function TeacherAttempt({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const { id, attemptId } = await params;
  await requireRoles(["teacher", "teacher_team", "admin", "support"], `/app/teacher/assessments/${id}/attempts/${attemptId}`);
  const detail = attemptDetail(attemptId);
  if (!detail || detail.assessment.id !== id) notFound();
  const student = get<any>(`SELECT full_name, phone FROM users WHERE id = ?`, detail.attempt.student_user_id);
  const percent = detail.attempt.max_score ? Math.round((Number(detail.attempt.score ?? 0) / Number(detail.attempt.max_score)) * 100) : 0;

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead
        title="تفاصيل المحاولة"
        sub={`${detail.assessment.title} · ${student?.full_name ?? "طالب"}`}
        actions={<BackLink fallback={`/app/teacher/assessments/${id}/attempts`} />}
      />
      <div className="grid-kpi" style={{ marginBottom: 14 }}>
        <div className="soft-panel"><div className="xs muted">المحاولة</div><div className="strong">{ar(detail.attempt.attempt_no)}</div></div>
        <div className="soft-panel"><div className="xs muted">الحالة</div><div><StatusBadge value={detail.attempt.status} /></div></div>
        <div className="soft-panel"><div className="xs muted">الدرجة</div><div className="strong" dir="ltr">{ar(Math.round(detail.attempt.score ?? 0))} / {ar(Math.round(detail.attempt.max_score ?? 0))} · {pct(percent)}</div></div>
        <div className="soft-panel"><div className="xs muted">التسليم</div><div className="small">{fmtDateTime(detail.attempt.submitted_at ?? detail.attempt.started_at)}</div></div>
      </div>

      <div className="stack gap-10">
        {detail.questions.map((q: any) => {
          const ans = q as any;
          const picked = Array.isArray(ans.selected) && ans.selected.length ? ans.selected.map((k: string) => keyAr(k)).join("، ") : "مفيش إجابة";
          const correct = Number(ans.is_correct ?? 0) === 1;
          return (
            <div key={q.id} className="card card-pad stack gap-8">
              <div className="row between wrap gap-8">
                <span className="small strong">سؤال {ar(q.position)}</span>
                <span className="row gap-6">
                  <span className="badge">{ar(q.points)} درجة</span>
                  {detail.attempt.status === "in_progress" ? null : <span className={`badge ${correct ? "badge-success" : "badge-warn"}`}>{correct ? "صح" : "خطأ"}</span>}
                </span>
              </div>
              <p className="small" style={{ margin: 0 }}>{q.stem}</p>
              <div className="xs muted">إجابة الطالب: <span className="strong">{picked}</span></div>
              {(() => {
                const imgs = (q as any).answer_images?.length ? (q as any).answer_images : (ans?.answer_asset_id ? [{ asset_id: ans.answer_asset_id, position: 1 }] : []);
                if (!imgs.length) return null;
                return (
                  <div className="row gap-6 wrap" style={{ alignSelf: "flex-start" }}>
                    {imgs.map((im: any) => (
                      <a key={im.asset_id} href={`/api/files/${im.asset_id}`} target="_blank" rel="noopener" className="btn btn-outline btn-sm">
                        صورة {ar(im.position)}
                      </a>
                    ))}
                  </div>
                );
              })()}
              {q.correct_key ? <div className="xs muted">الإجابة الصحيحة: <span className="strong">{keyAr(String(q.correct_key))}</span></div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
