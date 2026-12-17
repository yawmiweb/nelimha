import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, PageHead, StatusBadge, pl } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { assertCourseManager, coursePermissions, getCourseRow, requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { courseTree } from "@/lib/content";
import { branches, grades, subjects } from "@/lib/catalog";
import {
  addLectureAction, addUnitAction, createCourseAssessmentAction, deleteLectureAction, toggleCoursePublishAction,
  toggleLecturePublishAction, updateCourseAction, manualUnlockAction, saveCourseSupportAction,
} from "../../actions";
import { ar, countN, discountedPrice, fmtDateTime, fmtRelative, money } from "@/lib/format";
import { ExternalLink } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";
import { planAllows, readOnlyBlock } from "@/lib/plans";

export default async function CourseBuilder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], `/app/teacher/courses/${id}`);
  const course = getCourseRow(id);
  if (!course) notFound();
  const perms = coursePermissions(user, course);
  const readOnlyNote = readOnlyBlock(course.teacher_user_id, course.id);
  if (!perms.canManage) redirect("/app/teacher/courses");
  const tree = courseTree(course.id);
  const students = all<any>(
    `SELECT u.id, u.full_name, u.phone, e.starts_at, e.expires_at FROM enrollments e JOIN users u ON u.id = e.student_user_id
     WHERE e.course_id = ? AND e.status = 'active'`, course.id
  );
  const assessments = all<any>(`SELECT id, title, kind, status FROM assessments WHERE course_id = ? ORDER BY created_at DESC`, course.id);
  const support = get<any>(`SELECT * FROM course_support_settings WHERE course_id = ?`, course.id);
  const courseTickets = all<any>(
    `SELECT t.*, u.full_name FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
     WHERE t.scope = 'course' AND t.scope_id = ? ORDER BY t.updated_at DESC`, course.id
  );

  return (
    <div className="page">
      {readOnlyNote ? <div style={{ marginBottom: 14 }}><Alert tone="warn">{readOnlyNote}</Alert></div> : null}
      <PageHead
        title={course.title}
        sub={`${course.status === "published" ? "منشور" : "مسودة"} · ${money(course.price_cents)} · ${countN(students.length, "student")}`}
        actions={
          <>
            <Link href={`/app/teacher/preview/course/${course.id}`} className="btn btn-secondary btn-sm">معاينة كطالب</Link>
            {course.status === "published" ? <Link href={`/courses/${course.id}`} className="btn btn-outline btn-sm" target="_blank">الصفحة العامة <ExternalLink size={14} /></Link> : null}
            {readOnlyNote ? null : <form action={toggleCoursePublishAction}>
              <input type="hidden" name="courseId" value={course.id} />
              <SubmitButton className={course.status === "published" ? "btn btn-outline btn-sm" : "btn btn-primary btn-sm"}>
                {course.status === "published" ? "إلغاء النشر" : "نشر الكورس"}
              </SubmitButton>
            </form>}
          </>
        }
      />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="grid-2">
        <div className="stack gap-16">
          <section className="card">
            <div className="card-head"><h3>هيكل الكورس</h3><span className="xs muted">{pl(tree.reduce((n: number, u: any) => n + u.lectures.length, 0), "محاضرة واحدة", "محاضرتان", "محاضرات")}</span></div>
            <div className="card-body stack gap-12">
              {tree.map((unit: any) => (
                <div key={unit.id} className="soft-panel stack gap-8">
                  <div className="row between">
                    <span className="strong small">{unit.title}</span>
                    <span className="xs muted">{pl(unit.lectures.length, "محاضرة واحدة", "محاضرتان", "محاضرات")}</span>
                  </div>
                  {unit.lectures.map((l: any) => (
                    <div key={l.id} className="row between gap-8" style={{ background: "var(--card)", borderRadius: 10, padding: "6px 10px", border: "1px solid var(--line)" }}>
                      <Link href={`/app/teacher/lectures/${l.id}`} className="small strong">{l.title}</Link>
                      <span className="row gap-6">
                        <StatusBadge value={l.is_published ? "published" : "draft"} text={l.is_published ? "منشورة" : "مسودة"} /> {readOnlyNote ? null : (
                        <form action={toggleLecturePublishAction}>
                          <input type="hidden" name="lectureId" value={l.id} />
                          <SubmitButton className="btn btn-ghost btn-sm">{l.is_published ? "إخفاء" : "نشر"}</SubmitButton>
                        </form>)} {readOnlyNote ? null : (
                        <form action={deleteLectureAction}>
                          <input type="hidden" name="lectureId" value={l.id} />
                          <SubmitButton className="btn btn-ghost btn-sm" confirm="حذف المحاضرة وكل محتواها؟">حذف</SubmitButton>
                        </form>)}
                      </span>
                    </div>
                  ))} {readOnlyNote ? null : (
                  <form action={addLectureAction} className="row gap-6">
                    <input type="hidden" name="unitId" value={unit.id} />
                    <input className="input" name="title" placeholder="اسم محاضرة جديدة" />
                    <SubmitButton className="btn btn-outline btn-sm">إضافة محاضرة</SubmitButton>
                  </form>)}
                </div>
              ))} {readOnlyNote ? null : (
              <form action={addUnitAction} className="row gap-6">
                <input type="hidden" name="courseId" value={course.id} />
                <input className="input" name="title" placeholder="اسم وحدة جديدة (مثال: الشهر الأول)" />
                <SubmitButton className="btn btn-outline btn-sm">إضافة وحدة</SubmitButton>
              </form>)}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>التقييمات</h3></div> {readOnlyNote ? null : (
            <form action={createCourseAssessmentAction} className="row gap-8 wrap" style={{ padding: "12px 14px", borderBottom: "1px solid var(--line)" }}>
              <input type="hidden" name="courseId" value={course.id} />
              <input className="input" name="title" placeholder="اسم الواجب أو الامتحان" required style={{ flex: "1 1 200px", minWidth: 160 }} />
              <StyledSelect className="input" name="kind" defaultValue="homework" style={{ flex: "0 0 120px" }}>
                <option value="homework">واجب</option>
                <option value="exam">امتحان</option>
                <option value="quiz">تدريب</option>
              </StyledSelect>
              <SubmitButton className="btn btn-primary btn-sm">إنشاء</SubmitButton>
            </form>)}
            <div className="card-body stack gap-8">
              <p className="xs muted">بعد الإنشاء ارفع ملف الـ PDF من داخل التقييم: كل صفحة تتحول لسؤال، وبعدها اضبط مفتاح الإجابة وانشر.</p>
              {assessments.length === 0 ? <p className="small muted">لا تقييمات بعد — أنشئ أول واحد من الفورم فوق.</p> : assessments.map((a) => (
                <Link key={a.id} href={`/app/teacher/assessments/${a.id}`} className="soft-panel row between gap-8 hoverable">
                  <span className="small strong">{a.title}</span>
                  <StatusBadge value={a.status} />
                </Link>
              ))}
            </div>
          </section>
        </div>

        <div className="stack gap-16">
          {readOnlyNote ? null : <section className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>إعدادات الكورس</h3>
            <form action={updateCourseAction} className="form-grid-1" style={{ marginTop: 10 }}>
              <input type="hidden" name="courseId" value={course.id} />
              <label className="field"><span className="label">الاسم</span><input className="input" name="title" defaultValue={course.title} /></label>
              <label className="field"><span className="label">الوصف</span><textarea className="textarea" name="description" defaultValue={course.description} /></label>
              <div className="form-grid">
                <label className="field"><span className="label">الصف</span>
                  <StyledSelect className="select" name="grade_id" defaultValue={course.grade_level_id ?? ""}>
                    <option value="">بدون</option>
                    {grades().map((g) => <option key={g.id} value={g.id}>{g.system_name} — {g.name_ar}</option>)}
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">الشعبة</span>
                  <StyledSelect className="select" name="branch_id" defaultValue={course.branch_id ?? ""}>
                    <option value="">بدون</option>
                    {branches().map((b) => <option key={b.id} value={b.id}>{b.name_ar} — {b.grade_name}</option>)}
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">المادة</span>
                  <StyledSelect className="select" name="subject_id" defaultValue={course.subject_id ?? ""}>
                    <option value="">بدون</option>
                    {subjects().map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">نوع السعر</span>
                  <StyledSelect className="select" name="pricing_type" defaultValue={course.pricing_type}>
                    <option value="free">مجاني</option><option value="one_time">دفعة واحدة</option>
                    <option value="monthly">شهري</option><option value="term">بالترم</option><option value="yearly">سنوي</option>
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">السعر (ج.م)</span><ArabicNumberInput name="price" defaultValue={Math.round(course.price_cents / 100)} /></label>
                <label className="field"><span className="label">الخصم (% — من 0 لـ 99)</span>
                  <ArabicNumberInput name="discount" defaultValue={course.discount_pct ?? 0} />
                  <span className="xs muted">{(() => { const pr = discountedPrice(course.price_cents, course.discount_pct); return pr.hasDiscount ? `الطالب بيدفع ${ar(pr.final)} جنيه بدل ${ar(pr.base)} جنيه` : "السعر النهائي بيتحسب من النسبة، مش بيتكتب."; })()}</span>
                </label>
                {planAllows(course.teacher_user_id, "course_colors") ? (
                  <label className="field"><span className="label">قالب الصفحة</span>
                    <StyledSelect className="select" name="theme_key" defaultValue={course.theme_key}>
                      <option value="clean">أبيض نظيف</option><option value="dark">داكن راقٍ</option><option value="fresh">أزرق تعليمي</option>
                    </StyledSelect>
                  </label>
                ) : null}
              </div>
              <SubmitButton className="btn btn-primary">حفظ الإعدادات</SubmitButton>
            </form>
          </section>}

          <section className="card card-pad">
            <div className="row between gap-8">
              <h3 style={{ fontSize: "1rem" }}>طلاب الكورس</h3>
              <Link href={`/app/teacher/students?course=${course.id}`} className="btn btn-outline btn-sm">متابعة الطلاب</Link>
            </div>
            <div className="stack gap-6" style={{ marginTop: 8 }}>
              {students.length === 0 ? <p className="small muted">لا طلاب بعد.</p> : students.map((s) => (
                <div key={s.id} className="row between gap-8 small">
                  <span>{s.full_name}</span>
                  <span className="xs muted mono">{s.phone}</span>
                </div>
              ))}
            </div>
            <p className="xs muted" style={{ marginTop: 8 }}>أرقام الهواتف تظهر للمدرس فقط لأغراض المتابعة.</p>
          </section>

          <section className="card card-pad" id="support">
            <div className="row between gap-8">
              <h3 style={{ fontSize: "1rem" }}>دعم الكورس</h3>
              <span className="pill">{countN(courseTickets.length, "question")}</span>
            </div>
            <p className="xs muted" style={{ marginTop: 4 }}>
              ده الدعم اللي الطلاب بيشوفوه جوه صفحة الكورس. دعم نِلِمّها للحساب والتطبيق منفصل عنه.
            </p> {readOnlyNote ? null : (
            <form action={saveCourseSupportAction} className="form-grid-1" style={{ marginTop: 10 }}>
              <input type="hidden" name="courseId" value={course.id} />
              <label className="field"><span className="label">مواعيد الرد</span>
                <input className="input" name="replyHours" defaultValue={support?.reply_hours ?? ""} placeholder="مثال: كل يوم من 4 لـ 9 مساءً" />
              </label>
              <label className="field"><span className="label">ملاحظة للطلاب</span>
                <input className="input" name="replyNote" defaultValue={support?.reply_note ?? ""} placeholder="مثال: بنرد في خلال 24 ساعة" />
              </label>
              <label className="field"><span className="label">رقم واتساب للكورس (اختياري)</span>
                <input className="input mono" name="whatsapp" defaultValue={support?.whatsapp ?? ""} placeholder="رقم الموبايل" />
              </label>
              <label className="row gap-8 small" style={{ alignItems: "center" }}>
                <input type="checkbox" name="enabled" defaultChecked={support ? support.is_enabled === 1 : true} />
                دعم الكورس مفتوح للطلاب
              </label>
              <SubmitButton className="btn btn-primary btn-sm">حفظ إعدادات الدعم</SubmitButton>
            </form>)}
            <div className="stack gap-6" style={{ marginTop: 12 }}>
              {courseTickets.length === 0 ? <p className="small muted">مفيش أسئلة من الطلاب على الكورس ده لسه.</p> : courseTickets.map((t) => (
                <Link key={t.id} href={`/app/support/${t.id}`} className="soft-panel row between gap-8 hoverable">
                  <span>
                    <div className="small strong">{t.subject}</div>
                    <div className="xs muted">{t.full_name} · {fmtRelative(t.updated_at)}</div>
                  </span>
                  <StatusBadge value={t.status} />
                </Link>
              ))}
            </div>
          </section>

          <section className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>فتح يدوي لطالب</h3> {readOnlyNote ? null : (
            <form action={manualUnlockAction} className="form-grid-1" style={{ marginTop: 8 }}>
              <input type="hidden" name="courseId" value={course.id} />
              <label className="field"><span className="label">رقم هاتف الطالب</span><input className="input mono" name="phone" placeholder="رقم الموبايل" required /></label>
              <label className="field"><span className="label">نوع العنصر</span>
                <StyledSelect className="select" name="scopeType" defaultValue="section">
                  <option value="section">قسم محاضرة</option><option value="item">عنصر محتوى</option>
                </StyledSelect>
              </label>
              <label className="field"><span className="label">معرف العنصر</span><input className="input mono" name="scopeId" required placeholder="انسخه من صفحة المحاضرة" /></label>
              <SubmitButton className="btn btn-outline btn-sm">فتح يدوي</SubmitButton>
            </form>)}
          </section>
        </div>
      </div>
    </div>
  );
}
