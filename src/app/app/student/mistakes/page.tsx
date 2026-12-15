import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { parseSettings } from "@/lib/assessment";

export default async function MistakesPage() {
  const user = await requireUser("/app/student/mistakes");
  const rows = all<any>(
    `SELECT sa.*, q.position, q.correct_key, q.stem_text, v.settings_json, a.title, a.id AS assessment_id,
            (SELECT asset_id FROM assessment_question_pages qp WHERE qp.question_id = q.id LIMIT 1) AS page_asset
     FROM student_answers sa
     JOIN assessment_attempts at ON at.id = sa.attempt_id AND at.student_user_id = ?
     JOIN assessment_questions q ON q.id = sa.question_id
     JOIN assessment_versions v ON v.id = q.version_id
     JOIN assessments a ON a.id = at.assessment_id
     WHERE sa.is_correct = 0
     ORDER BY at.submitted_at DESC LIMIT 60`, user.id
  );
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="دفتر الأخطاء" sub="كل سؤال أخطأت فيه، عشان تراجعه قبل الامتحان" />
      {rows.length === 0 ? (
        <div className="card"><Empty title="لا أخطاء مسجلة" hint="أي سؤال تخطئ فيه هيظهر هنا تلقائيًا." icon={<NotebookPen size={20} />} action={<Link href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</Link>} /></div>
      ) : (
        <div className="stack gap-12">
          {rows.map((r) => {
            const settings = parseSettings(r.settings_json);
            let selected: string[] = [];
            try { selected = JSON.parse(r.selected_json || "[]"); } catch { selected = []; }
            return (
              <div key={r.id} className="card card-pad stack gap-8">
                <div className="row between wrap gap-8">
                  <span className="small strong">{r.title} · سؤال {r.position}</span>
                  <span className="badge badge-danger">إجابتك: {selected.join(", ").toUpperCase() || "بدون إجابة"}</span>
                </div>
                {r.page_asset ? (
                  <div style={{ maxWidth: 420, border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
                    <img src={`/api/files/${r.page_asset}`} alt={`سؤال ${r.position}`} style={{ width: "100%", display: "block" }} />
                  </div>
                ) : <p className="small">{r.stem_text}</p>}
                {settings.show_answers ? <p className="small muted">الإجابة الصحيحة: <span className="badge badge-success">{(r.correct_key ?? "").toUpperCase()}</span></p> : null}
                <Link href={`/app/student/assessments/${r.assessment_id}`} className="btn btn-outline btn-sm" style={{ alignSelf: "start" }}>أعد التدريب</Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
