import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { branches, grades, subjects, systems, currentYear } from "@/lib/catalog";
import { createCourseAction } from "../actions";
import { money } from "@/lib/format";
import { BookOpen } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";

export default async function TeacherCourses({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; field?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], "/app/teacher/courses");
  const courses = all<any>(
    `SELECT c.*, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status='active') AS students
     FROM courses c WHERE c.teacher_user_id = ? ORDER BY c.created_at DESC`, user.id
  );
  return (
    <div className="page">
      <PageHead title="كورساتي" sub="أنشئ كورسات، نظّم وحدات ومحاضرات، وانشرها بعد الاعتماد" />
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>الكورسات</h3><span className="xs muted">{courses.length}</span></div>
          <div className="card-body stack gap-8">
            {courses.length === 0 ? <Empty title="لا كورسات بعد" hint="أنشئ أول كورس من النموذج المجاور." icon={<BookOpen size={20} />} /> : courses.map((c) => (
              <Link key={c.id} href={`/app/teacher/courses/${c.id}`} className="soft-panel row between gap-8 hoverable">
                <span>
                  <div className="small strong">{c.title}</div>
                  <div className="xs muted">{money(c.price_cents)} · {c.students} طالب</div>
                </span>
                <StatusBadge value={c.status} />
              </Link>
            ))}
          </div>
        </section>
        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>كورس جديد</h3>
          <form action={createCourseAction} noValidate className="form-grid-1" style={{ marginTop: 10 }}>
            <label className={`field${sp.field === "title" ? " field-invalid" : ""}`}><span className="label">اسم الكورس</span><input className="input" name="title" aria-invalid={sp.field === "title" ? true : undefined} placeholder="مثال: الرياضيات — التفاضل والتكامل" /></label>
            <label className="field"><span className="label">وصف مختصر</span><textarea className="textarea" name="description" placeholder="عن الكورس ومحتواه" /></label>
            <div className="form-grid">
              <label className="field"><span className="label">النظام</span>
                <StyledSelect className="select" name="system_id" defaultValue="">
                  <option value="">بدون تحديد</option>
                  {systems().map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
                </StyledSelect>
              </label>
              <label className="field"><span className="label">الصف</span>
                <StyledSelect className="select" name="grade_id" defaultValue="">
                  <option value="">بدون تحديد</option>
                  {grades().map((g) => <option key={g.id} value={g.id}>{g.system_name} — {g.name_ar}</option>)}
                </StyledSelect>
              </label>
              <label className="field"><span className="label">الشعبة</span>
                <StyledSelect className="select" name="branch_id" defaultValue="">
                  <option value="">بدون تحديد</option>
                  {branches().map((b) => <option key={b.id} value={b.id}>{b.system_name} — {b.grade_name} — {b.name_ar}</option>)}
                </StyledSelect>
              </label>
              <label className="field"><span className="label">المادة</span>
                <StyledSelect className="select" name="subject_id" defaultValue="">
                  <option value="">بدون تحديد</option>
                  {subjects().map((s) => <option key={s.id} value={s.id}>{s.name_ar} ({s.system_name})</option>)}
                </StyledSelect>
              </label>
              <label className="field"><span className="label">نوع السعر</span>
                <StyledSelect className="select" name="pricing_type" defaultValue="one_time">
                  <option value="free">مجاني</option><option value="one_time">دفعة واحدة</option>
                  <option value="monthly">شهري</option><option value="term">بالترم</option><option value="yearly">سنوي</option>
                </StyledSelect>
              </label>
              <label className="field"><span className="label">السعر (ج.م)</span><input className="input" name="price" type="number" min={0} step={1} defaultValue={0} /></label>
              <label className="field"><span className="label">قالب الصفحة</span>
                <StyledSelect className="select" name="theme_key" defaultValue="clean">
                  <option value="clean">أبيض نظيف</option><option value="dark">داكن راقٍ</option><option value="fresh">أزرق تعليمي</option>
                </StyledSelect>
              </label>
            </div>
            <SubmitButton className="btn btn-primary">إنشاء كورس (مسودة)</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}
