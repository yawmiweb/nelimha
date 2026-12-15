import Link from "next/link";
import { PageHead, StatusBadge, Empty } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { money } from "@/lib/format";
import { BookOpen } from "lucide-react";

export default async function AcademyCourses() {
  const user = await requireRoles(["academy"], "/app/academy/courses");
  const courses = all<any>(
    `SELECT c.*, u.full_name AS teacher_name FROM courses c JOIN users u ON u.id = c.teacher_user_id
     WHERE c.academy_user_id = ? OR c.teacher_user_id = ? ORDER BY c.created_at DESC`, user.id, user.id
  );
  return (
    <div className="page">
      <PageHead title="كورسات الأكاديمية" sub="كل كورس يظهر باسم المدرس المسؤول" actions={<Link href="/app/teacher/courses" className="btn btn-primary btn-sm">إنشاء كورس</Link>} />
      {courses.length === 0 ? <div className="card"><Empty title="لا كورسات" icon={<BookOpen size={20} />} /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الكورس</th><th>المدرس</th><th>السعر</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="strong">{c.title}</td>
                  <td className="small muted">{c.teacher_name}</td>
                  <td>{money(c.price_cents)}</td>
                  <td><StatusBadge value={c.status} /></td>
                  <td><Link href={`/app/teacher/courses/${c.id}`} className="btn btn-ghost btn-sm">إدارة</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
