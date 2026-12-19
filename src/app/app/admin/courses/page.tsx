import Link from "next/link";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { toggleCourseStatusAction } from "../actions";
import { money } from "@/lib/format";
import { ar } from "@/lib/format";

export default async function AdminCourses({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  await requireAdminArea("/app/admin/courses", ["admin"]);
  const courses = all<any>(
    `SELECT c.*, u.full_name AS teacher_name, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status='active') AS students
     FROM courses c JOIN users u ON u.id = c.teacher_user_id ORDER BY c.created_at DESC`
  );
  return (
    <div className="page">
      <PageHead title="الكورسات" sub="مراجعة وإيقاف نشر الكورسات المخالفة" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم التحديث.</Alert></div> : null}
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>الكورس</th><th>المدرس</th><th>السعر</th><th>طلاب</th><th>الحالة</th><th>إجراء</th></tr></thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/courses/${c.id}`} className="strong">{c.title}</Link></td>
                <td className="small muted">{c.teacher_name}</td>
                <td>{money(c.price_cents)}</td>
                <td>{ar(c.students)}</td>
                <td><StatusBadge value={c.status} /></td>
                <td>
                  <form action={toggleCourseStatusAction}>
                    <input type="hidden" name="courseId" value={c.id} />
                    <SubmitButton className="btn btn-ghost btn-sm">{c.status === "published" ? "إيقاف النشر" : "نشر"}</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
