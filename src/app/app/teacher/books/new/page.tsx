import Link from "next/link";
import { Alert, PageHead } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { createBookPageAction } from "../actions";
import BookForm from "./BookForm";

/**
 * إضافة كتاب: نموذج واحد بأربع مجموعات (بيانات، سعر ومخزون، غلاف، حالة النشر)
 * ومعاينة حيّة على الجنب. النشر بيحتاج غلاف وسعر ونسخ، والمسودة بتتحفظ ناقصة.
 */
export default async function NewBookPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/books/new", ["teacher", "teacher_team"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const subjects = all<any>(`SELECT id, name_ar, system_id FROM subjects ORDER BY sort, name_ar`);
  const grades = all<any>(`SELECT g.id, g.name_ar, g.system_id, s.name_ar AS system_name FROM grade_levels g
    LEFT JOIN education_systems s ON s.id = g.system_id ORDER BY s.sort, g.sort`);
  const branches = all<any>(`SELECT id, grade_level_id, name_ar FROM branches ORDER BY sort`);
  const years = all<any>(`SELECT id, label, system_id FROM academic_years ORDER BY label DESC`);

  return (
    <div className="page stack gap-16">
      <PageHead
        title="إضافة كتاب جديد"
        sub="بيانات الكتاب والسعر والمخزون والغلاف في شاشة واحدة، والمعاينة بتوريك الكتاب زي ما الطالب هيشوفه."
        actions={<Link href="/app/teacher/books" className="btn btn-outline btn-sm">رجوع للكتب</Link>}
      />
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}
      <BookForm
        action={createBookPageAction}
        teacherName={user.full_name ?? "المدرس"}
        courses={courses}
        subjects={subjects}
        grades={grades}
        branches={branches}
        years={years}
      />
    </div>
  );
}
