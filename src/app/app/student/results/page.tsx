import Link from "next/link";
import { PageHead, Empty, StatusBadge } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { ar, fmtDateTime, label, pct } from "@/lib/format";
import { ClipboardList } from "lucide-react";

export default async function ResultsList() {
  const user = await requireUser("/app/student/results");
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
          ? `${ar(graded.length)} محاولة مصححة · متوسط ${pct(avg)}`
          : "كل المحاولات والدرجات"}
      />
      {rows.length === 0 ? (
        <div className="card"><Empty title="لا توجد نتائج بعد" hint="حل أول واجب من كورساتك." icon={<ClipboardList size={20} />} action={<Link href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</Link>} /></div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>التقييم</th><th>الكورس</th><th>النوع</th><th>التاريخ</th><th>الدرجة</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="strong">{r.title}</td>
                  <td className="small muted">{r.course_title}</td>
                  <td><span className="badge">{label(r.kind)}</span></td>
                  <td className="small muted">{fmtDateTime(r.submitted_at ?? r.started_at)}</td>
                  <td className="strong" style={{ fontVariantNumeric: "tabular-nums" }}>{r.status === "in_progress" ? "—" : `${ar(Math.round(r.score ?? 0))} من ${ar(Math.round(r.max_score ?? 0))}`}</td>
                  <td><StatusBadge value={r.status} /></td>
                  <td>{r.status === "in_progress"
                    ? <Link href={`/app/student/attempts/${r.id}`} className="btn btn-ghost btn-sm">متابعة</Link>
                    : <Link href={`/app/student/results/${r.id}`} className="btn btn-ghost btn-sm">التحليل</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
