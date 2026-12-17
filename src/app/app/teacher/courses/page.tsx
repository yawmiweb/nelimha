import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { branches, grades, subjects, systems } from "@/lib/catalog";
import { createCourseAction } from "../actions";
import { ar, countN, money } from "@/lib/format";
import { BookOpen, ChevronLeft, Plus } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";
import { planLimits, readOnlyCourseIds } from "@/lib/plans";

export default async function TeacherCourses({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; field?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], "/app/teacher/courses");
  const courses = all<any>(
    `SELECT c.*, s.name_ar AS subject_name, g.name_ar AS grade_name,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status='active') AS students
     FROM courses c
     LEFT JOIN subjects s ON s.id = c.subject_id
     LEFT JOIN grade_levels g ON g.id = c.grade_level_id
     WHERE c.teacher_user_id = ? ORDER BY c.created_at DESC`, user.id
  );
  const limits = planLimits(user.id);
  const readOnly = new Set(readOnlyCourseIds(user.id));
  return (
    <div className="page stack gap-16">
      <PageHead title="كورساتي" sub="أنشئ كورسات، نظّم وحدات ومحاضرات، وانشرها بعد الاعتماد" />
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {readOnly.size > 0 ? (
        <Alert tone="warn">
          خطتك «{limits.planName}» بتسمح بـ {ar(limits.courses ?? 0)} كورس — و{ar(readOnly.size)} فوق الحد للقراءة بس. كورساتك وطلابك زي ما هما، وتقدر تفتحهم وتشوفهم، بس التعديل فيهم مقفول لحد ما تطلب خطة أكبر من «خطتي».
        </Alert>
      ) : null}

      <section className="card">
        <div className="card-head">
          <h3 className="row gap-8" style={{ alignItems: "center" }}><BookOpen size={16} color="var(--accent)" />كورساتي</h3>
          <span className="xs muted">{countN(courses.length, "course")}</span>
        </div>
        <div className="card-body">
          {courses.length === 0 ? (
            <Empty title="لا كورسات بعد" hint="أنشئ أول كورس من النموذج تحت." icon={<BookOpen size={20} />} />
          ) : courses.map((c) => (
            <Link key={c.id} href={`/app/teacher/courses/${c.id}`} className="course-row">
              <span className="course-main">
                <span className="course-title">{c.title}</span>
                <span className="course-meta">
                  {[c.grade_name ?? c.subject_name, money(c.price_cents), countN(c.students, "student")].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="course-side">
                {readOnly.has(c.id) ? <span className="badge">للقراءة بس</span> : null}
                <StatusBadge value={c.status} />
                <ChevronLeft size={16} className="seg-go" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card" id="new-course">
        <div className="card-head">
          <h3 className="row gap-8" style={{ alignItems: "center" }}><Plus size={16} color="var(--accent)" />كورس جديد</h3>
        </div>
        <div className="card-body">
          <form action={createCourseAction} noValidate>
            <section className="form-section">
              <h2 className="form-section-title">البيانات الأساسية</h2>
              <label className={`field${sp.field === "title" ? " field-invalid" : ""}`}>
                <span className="label">اسم الكورس</span>
                <input className="input" name="title" aria-invalid={sp.field === "title" ? true : undefined} placeholder="مثال: الرياضيات — التفاضل والتكامل" />
              </label>
              <label className="field">
                <span className="label">وصف مختصر</span>
                <textarea className="textarea" name="description" placeholder="عن الكورس ومحتواه" />
              </label>
            </section>

            <section className="form-section">
              <h2 className="form-section-title">التصنيف</h2>
              <div className="form-grid cols-2">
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
              </div>
            </section>

            <section className="form-section">
              <h2 className="form-section-title">السعر والشكل</h2>
              <div className="form-grid">
                <label className="field"><span className="label">نوع السعر</span>
                  <StyledSelect className="select" name="pricing_type" defaultValue="one_time">
                    <option value="free">مجاني</option><option value="one_time">دفعة واحدة</option>
                    <option value="monthly">شهري</option><option value="term">بالترم</option><option value="yearly">سنوي</option>
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">السعر (ج.م)</span><ArabicNumberInput name="price" defaultValue={0} /></label>
                <label className="field"><span className="label">قالب الصفحة</span>
                  <StyledSelect className="select" name="theme_key" defaultValue="clean">
                    <option value="clean">أبيض نظيف</option><option value="dark">داكن راقٍ</option><option value="fresh">أزرق تعليمي</option>
                  </StyledSelect>
                </label>
              </div>
            </section>

            <div className="row" style={{ marginTop: 4 }}>
              <SubmitButton className="btn btn-primary">إنشاء كورس (مسودة)</SubmitButton>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
