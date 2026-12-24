import Link from "next/link";
import { PageHead, Empty, StatusBadge, Pct } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { agree, ar, countPhrase, fmtDateTime, label, pct, degreeText } from "@/lib/format";
import { ClipboardList } from "@/components/icons";

export default async function ResultsList() {
  const user = await requireRoles(["student"], "/app/student/results");
  const rows = all<any>(
    `SELECT at.*, a.title, a.kind, c.title AS course_title FROM assessment_attempts at
     JOIN assessments a ON a.id = at.assessment_id JOIN courses c ON c.id = a.course_id
     WHERE at.student_user_id = ? ORDER BY at.started_at DESC`, user.id
  );
  const graded = rows.filter((r) => r.status !== "in_progress");
  const avg = graded.length
    ? Math.round(graded.reduce((sum, r) => sum + (Number(r.score ?? 0) / Math.max(1, Number(r.max_score ?? 0))) * 100, 0) / graded.length)
    : 0;
  return (
    <div className="page">
      <PageHead
        title="نتائجي"
        sub={rows.length
          ? `${countPhrase(graded.length, "attempt")} ${agree(graded.length, { one: "مصححة", two: "مصححتان", few: "مصححة", many: "مصححة" })} · متوسط ${pct(avg)}`
          : "كل المحاولات والدرجات"}
      />
      {rows.length === 0 ? (
        <div className="card"><Empty title="لا توجد نتائج بعد" hint="حل أول واجب من كورساتك." icon={<ClipboardList size={20} />} action={<Link href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</Link>} /></div>
      ) : (
        <div className="stack gap-10">
          {rows.map((r) => {
            const pctv = r.max_score ? Math.round((Number(r.score ?? 0) / Number(r.max_score)) * 100) : 0;
            const open = r.status === "in_progress";
            return (
              <div key={r.id} className="res-row card">
                <div className="res-score">
                  {open ? <span className="badge badge-warn">مفتوح</span> : (
                    <>
                      <span className="res-score-num">{ar(Math.round(r.score ?? 0))}<span className="res-score-max"> من {ar(Math.round(r.max_score ?? 0))}</span></span>
                      <span className={`badge ${pctv >= 50 ? "badge-success" : "badge-warn"}`}><Pct value={pctv} /></span>
                    </>
                  )}
                </div>
                <div className="res-main">
                  <div className="res-title">{r.title}</div>
                  <div className="res-tags">
                    <span className="badge">{label(r.kind)}</span>
                    {/* «مصحح» مش محتاجة تظهر جنب الدرجة والنسبة: الاتنين بيقولوا إنها اتصححت.
                        بتظهر بس لما المحاولة مستنية تصحيح يدوي. */}
                    {open || r.status === "graded" ? null : <StatusBadge value={r.status} />}
                  </div>
                  <div className="res-meta">{r.course_title}</div>
                  <div className="res-meta res-when">{fmtDateTime(r.submitted_at ?? r.started_at)}</div>
                </div>
                <Link href={open ? `/app/student/attempts/${r.id}` : `/app/student/results/${r.id}`} className={`btn btn-sm ${open ? "btn-primary" : "btn-outline"}`}>
                  {open ? "كمّل الحل" : "التحليل"}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
