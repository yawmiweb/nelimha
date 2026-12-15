import Link from "next/link";
import { Empty, PageHead, Progress, StatusBadge } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { courseProgress } from "@/lib/student";
import { fmtDate } from "@/lib/format";
import { Users } from "lucide-react";

const SEGS: { key: string; label: string; hint: string }[] = [
  { key: "all", label: "كل الطلاب", hint: "كل المشتركين في كورساتك" },
  { key: "top", label: "الأوائل", hint: "متوسط ٦٥٪ أو أعلى" },
  { key: "behind", label: "متأخرون", hint: "سلّموا ومتوسطهم أقل من ٦٠٪" },
  { key: "never", label: "لم يدخلوا", hint: "مشترك ولم يفتح أي محتوى" },
  { key: "unpaid", label: "غير مدفوعين", hint: "لا يوجد اشتراك مؤكد" },
];

export default async function TeacherStudents({ searchParams }: { searchParams: Promise<{ seg?: string }> }) {
  const sp = await searchParams;
  const seg = SEGS.some((s) => s.key === sp.seg) ? sp.seg! : "all";
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], "/app/teacher/students");
  const rows = all<any>(
    `SELECT u.id, u.full_name, u.phone, c.id AS course_id, c.title AS course_title, e.starts_at, e.expires_at, e.status,
            (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = u.id AND at.status <> 'in_progress') AS attempts,
            (SELECT COALESCE(AVG(at.score * 100.0 / NULLIF(at.max_score,0)),0) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = u.id AND at.status <> 'in_progress') AS avg_score,
            (SELECT COUNT(*) FROM content_completions cc WHERE cc.user_id = u.id) AS completions,
            (SELECT COUNT(*) FROM subscription_orders o WHERE o.course_id = c.id AND o.student_user_id = u.id AND o.status = 'confirmed') AS paid
     FROM enrollments e JOIN users u ON u.id = e.student_user_id JOIN courses c ON c.id = e.course_id
     WHERE c.teacher_user_id = ? ORDER BY e.created_at DESC`, user.id
  );

  const filtered = rows.filter((r) => {
    if (seg === "top") return r.avg_score >= 65;
    if (seg === "behind") return r.attempts > 0 && r.avg_score < 60;
    if (seg === "never") return r.completions === 0;
    if (seg === "unpaid") return r.paid === 0;
    return true;
  });
  const counts: Record<string, number> = {
    all: rows.length,
    top: rows.filter((r) => r.avg_score >= 65).length,
    behind: rows.filter((r) => r.attempts > 0 && r.avg_score < 60).length,
    never: rows.filter((r) => r.completions === 0).length,
    unpaid: rows.filter((r) => r.paid === 0).length,
  };

  return (
    <div className="page">
      <PageHead
        title="طلابي"
        sub={SEGS.find((s) => s.key === seg)?.hint ?? "الطلاب المشتركون في كورساتك فقط"}
        actions={<Link href="/app/teacher" className="btn btn-outline btn-sm">رجوع للوحة</Link>}
      />
      <div className="chips" style={{ marginBottom: 14 }}>
        {SEGS.map((s) => (
          <Link key={s.key} href={`/app/teacher/students?seg=${s.key}`} className={`chip ${seg === s.key ? "active" : ""}`}>
            {s.label} <span className="xs">({counts[s.key] ?? 0})</span>
          </Link>
        ))}
      </div>
      {filtered.length === 0 ? (
        <div className="card"><Empty title="لا طلاب في هذا الفلتر" hint="جرّب فلتر تاني أو استنى أول اشتراك مؤكد." icon={<Users size={20} />} /></div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الطالب</th><th>الهاتف</th><th>الكورس</th><th>الاشتراك</th><th>التقييمات</th><th>المتوسط</th><th>التقدم</th></tr></thead>
            <tbody>
              {filtered.map((r) => {
                const p = courseProgress(r.id, r.course_id);
                return (
                  <tr key={`${r.id}-${r.course_id}`}>
                    <td className="strong">{r.full_name}</td>
                    <td className="mono small">{r.phone}</td>
                    <td className="small muted">{r.course_title}</td>
                    <td><StatusBadge value={r.status} /><div className="xs muted">{fmtDate(r.expires_at)}</div></td>
                    <td>{r.attempts}</td>
                    <td className="strong">{Math.round(r.avg_score)}%</td>
                    <td style={{ minWidth: 120 }}><Progress value={p.percent} /><span className="xs muted">{p.percent}%</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
