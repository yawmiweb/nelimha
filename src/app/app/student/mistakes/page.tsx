import Link from "next/link";
import { NotebookPen, RotateCcw } from "@/components/icons";
import { Empty, PageHead } from "@/components/ui";
import { SafeImage } from "@/components/SafeImage";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { parseSettings } from "@/lib/assessment";
import { agree, ar, countPhrase } from "@/lib/format";

/** حروف الاختيار من متعدد في الواجهة عربية، والمفتاح في قاعدة البيانات لاتيني */
const LETTER: Record<string, string> = { A: "أ", B: "ب", C: "ج", D: "د", E: "هـ" };
const letters = (keys: string[]) => keys.map((k) => LETTER[String(k).trim().toUpperCase()] ?? k).join("، ");

export default async function MistakesPage() {
  const user = await requireRoles(["student"], "/app/student/mistakes");
  const rows = all<any>(
    `SELECT sa.*, q.position, q.correct_key, q.stem_text, v.settings_json, a.title, a.id AS assessment_id,
            (SELECT qp.asset_id FROM assessment_question_pages qp
               JOIN media_assets ma ON ma.id = qp.asset_id
              WHERE qp.question_id = q.id LIMIT 1) AS page_asset
     FROM student_answers sa
     JOIN assessment_attempts at ON at.id = sa.attempt_id AND at.student_user_id = ?
     JOIN assessment_questions q ON q.id = sa.question_id
     JOIN assessment_versions v ON v.id = q.version_id
     JOIN assessments a ON a.id = at.assessment_id
     WHERE sa.is_correct = 0
     ORDER BY at.submitted_at DESC, q.position LIMIT 60`, user.id
  );

  const groups = new Map<string, { id: string; title: string; items: any[] }>();
  const empty: any[] = [];
  for (const r of rows) {
    const g = groups.get(r.assessment_id) ?? { id: r.assessment_id, title: r.title, items: empty };
    g.items.push(r);
    groups.set(r.assessment_id, g);
  }

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead
        title="دفتر الأخطاء"
        sub={rows.length
          ? `${countPhrase(rows.length, "question")} ${agree(rows.length, { one: "محتاج", two: "محتاجان", few: "محتاجة", many: "محتاج" })} مراجعة في ${countPhrase(groups.size, "assessment")}`
          : "كل سؤال أخطأت فيه، عشان تراجعه قبل الامتحان"}
      />
      {rows.length === 0 ? (
        <div className="card"><Empty title="لا أخطاء مسجلة" hint="أي سؤال تخطئ فيه هيظهر هنا تلقائيًا." icon={<NotebookPen size={20} />} action={<Link href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</Link>} /></div>
      ) : (
        <div className="stack gap-16">
          {[...groups.values()].map((g) => (
            <section key={g.id} className="card">
              <div className="card-head">
                <div className="stack gap-2">
                  <h3>{g.title}</h3>
                  <span className="xs muted">{countPhrase(g.items.length, "question")} {agree(g.items.length, { one: "محتاج", two: "محتاجان", few: "محتاجة", many: "محتاج" })} مراجعة</span>
                </div>
                <Link href={`/app/student/assessments/${g.id}`} className="btn btn-outline btn-sm"><RotateCcw size={14} /> أعد التدريب</Link>
              </div>
              <div className="card-body stack gap-10">
                {g.items.map((r) => {
                  const settings = parseSettings(r.settings_json);
                  let selected: string[] = [];
                  try { selected = JSON.parse(r.selected_json || "[]"); } catch { selected = []; }
                  return (
                    <div key={r.id} className="mistake-row">
                      <div className="mistake-side">
                        <span className="mistake-num">سؤال {ar(r.position)}</span>
                        <span className="badge badge-danger">إجابتك: {selected.length ? letters(selected) : "بدون إجابة"}</span>
                        {settings.show_answers ? <span className="badge badge-success">الصح: {letters([String(r.correct_key ?? "")])}</span> : null}
                      </div>
                      <div className="mistake-body">
                        {r.page_asset
                          ? <SafeImage
                              src={`/api/files/${r.page_asset}`}
                              alt={`سؤال ${ar(r.position)}`}
                              note="صورة السؤال مش متاحة دلوقتي، افتح التقييم من «أعد التدريب»."
                              fallback={String(r.stem_text ?? "").trim() ? <p className="small" style={{ margin: 0 }}>{r.stem_text}</p> : undefined}
                              style={{ width: "100%", display: "block", borderRadius: 12 }} />
                          : <p className="small" style={{ margin: 0 }}>{r.stem_text}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
