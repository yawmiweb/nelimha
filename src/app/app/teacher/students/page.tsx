import { Empty, PageHead, Progress, StatusBadge } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { courseProgress } from "@/lib/student";
import { fmtDate } from "@/lib/format";
import { Users } from "lucide-react";

export default async function TeacherStudents() {
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], "/app/teacher/students");
  const rows = all<any>(
    `SELECT u.id, u.full_name, u.phone, c.id AS course_id, c.title AS course_title, e.starts_at, e.expires_at, e.status,
            (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = u.id AND at.status <> 'in_progress') AS attempts,
            (SELECT COALESCE(AVG(at.score * 100.0 / NULLIF(at.max_score,0)),0) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = u.id AND at.status <> 'in_progress') AS avg_score
     FROM enrollments e JOIN users u ON u.id = e.student_user_id JOIN courses c ON c.id = e.course_id
     WHERE c.teacher_user_id = ? ORDER BY e.created_at DESC`, user.id
  );
  return (
    <div className="page">
      <PageHead title="طلابي" sub="الطلاب المشتركون في كورساتك فقط" />
      {rows.length === 0 ? <div className="card"><Empty title="لا طلاب بعد" hint="بعد تأكيد أول طلب اشتراك سيظهر الطالب هنا." icon={<Users size={20} />} /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الطالب</th><th>الهاتف</th><th>الكورس</th><th>الاشتراك</th><th>التقييمات</th><th>المتوسط</th><th>التقدم</th></tr></thead>
            <tbody>
              {rows.map((r) => {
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
