import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { CourseCoverBox } from "@/components/CourseCard";
import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { branches, grades, subjects, systems } from "@/lib/catalog";
import { createCourseAction } from "../actions";
import { ar, countN, money, gradeBadge } from "@/lib/format";
import { BookOpen, ChevronLeft, Plus } from "@/components/icons";
import { StyledSelect } from "@/components/StyledSelect";
import { AcademicFields } from "@/components/AcademicFields";
import { planLimits, readOnlyCourseIds } from "@/lib/plans";

export default async function TeacherCourses({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; field?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/courses", ["teacher", "teacher_team", "admin", "academy"]);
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
      <PageHead title="كورساتي" sub="أنشئ كورسات، نظم وحدات ومحاضرات، وانشرها بعد الاعتماد" />
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {readOnly.size > 0 ? (
        <Alert tone="warn">
          {ar(readOnly.size)} كورس عندك فوق الحد المسموح لحسابك ({ar(limits.courses ?? 0)} كورس)، كورساتك وطلابك زي ما هما وتقدر تفتحهم وتشوفهم، بس التعديل فيهم مقفول لحد ما تتواصل مع إدارة المنصة.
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
          ) : (
            <div className="course-table">
              <div className="course-head">
                <span>الكورس</span>
                <span className="course-cells"><span>الحالة</span><span>الطلاب</span><span>السعر</span></span>
                <span />
              </div>
              {courses.map((c) => (
                <Link key={c.id} href={`/app/teacher/courses/${c.id}`} className="course-row">
                  <span className="course-thumb" aria-hidden><CourseCoverBox course={c} className="course-thumb-inner" /></span>
                  <span className="course-main">
                    <span className="course-title">{c.title}</span>
                    <span className="course-meta">{[gradeBadge(c.grade_name) || c.subject_name].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="course-cells">
                    <span className="course-cell">
                      <StatusBadge value={c.status} />
                      {readOnly.has(c.id) ? <span className="badge">للقراءة بس</span> : null}
                    </span>
                    <span className="course-cell">{countN(c.students, "student")}</span>
                    <span className="course-cell">{money(c.price_cents)}</span>
                  </span>
                  <ChevronLeft size={16} className="seg-go" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="card" id="new-course">
        <div className="card-head">
          <h3 className="row gap-8" style={{ alignItems: "center" }}><Plus size={16} color="var(--accent)" />كورس جديد</h3>
        </div>
        <div className="card-body">
          <form action={createCourseAction} noValidate className="newcourse-form">
            <section className="form-section">
              <h2 className="form-section-title">البيانات الأساسية</h2>
              <label className={`field${sp.field === "title" ? " field-invalid" : ""}`}>
                <span className="label">اسم الكورس</span>
                <input className="input" name="title" aria-invalid={sp.field === "title" ? true : undefined} placeholder="مثال: الرياضيات، التفاضل والتكامل" />
              </label>
              <label className="field">
                <span className="label">وصف مختصر</span>
                <textarea className="textarea" name="description" placeholder="عن الكورس ومحتواه" />
              </label>
            </section>

            <section className="form-section">
              <h2 className="form-section-title">التصنيف</h2>
              <AcademicFields
                systems={systems().map((s) => ({ id: s.id, name_ar: s.name_ar }))}
                grades={grades().map((g) => ({ id: g.id, system_id: g.system_id, name_ar: g.name_ar }))}
                branches={branches().map((b) => ({ id: b.id, grade_level_id: b.grade_level_id, name_ar: b.name_ar }))}
                subjects={subjects().map((x) => ({ id: x.id, system_id: x.system_id, name_ar: x.name_ar }))}
              />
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
                <label className="field"><span className="label">السعر (ج.م)</span><ArabicNumberInput name="price" defaultValue="" placeholder="0" style={{ textAlign: "right" }} /><span className="field-hint">سيبها 0 لو الكورس مجاني</span></label>
                <label className="field"><span className="label">قالب الصفحة</span>
                  <StyledSelect className="select" name="theme_key" defaultValue="clean">
                    <option value="clean">أبيض نظيف</option><option value="dark">داكن راقٍ</option><option value="fresh">أزرق تعليمي</option>
                  </StyledSelect>
                </label>
              </div>
            </section>

            <div className="row" style={{ marginTop: 4 }}>
              <SubmitButton className="btn btn-primary btn-block">إنشاء كورس (مسودة)</SubmitButton>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
