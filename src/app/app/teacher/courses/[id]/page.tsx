import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { DateField } from "@/components/DateField";
import { coverKeyOf, coverPresets } from "@/lib/covers";
import { toneForSubjectId } from "@/lib/cover-tone";
import { releaseAtFor, scheduleSlots, WEEKDAYS } from "@/lib/release";
import { whenLabel } from "@/lib/when";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SaveBanner } from "@/components/SaveBanner";
import { Alert, PageHead, Price, StatusBadge, pl, Empty } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { assertCourseManager, coursePermissions, getCourseRow, requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { courseTree } from "@/lib/content";
import { branches, grades, subjects, systems } from "@/lib/catalog";
import {
  addLectureAction, addUnitAction, createCourseAssessmentAction, deleteLectureAction, toggleCoursePublishAction,
  toggleLecturePublishAction, updateCourseAction, manualUnlockAction, saveCourseSupportAction, saveCourseCoverAction, addScheduleSlotAction, removeScheduleSlotAction, saveReleaseAllAction, setLectureReleaseAction, resetLectureReleaseAction } from "../../actions";
import { ar, countN, discountedPrice, fmtDateTime, fmtRelative, formatTime, HALF_HOURS, money } from "@/lib/format";
import { PLAYER_LAYOUTS } from "@/lib/appearance";

import { ExternalLink, Users, ClipboardCheck, BookOpen } from "@/components/icons";
import { StyledSelect } from "@/components/StyledSelect";
import { AcademicFields } from "@/components/AcademicFields";
import { planAllows, readOnlyBlock } from "@/lib/plans";

export default async function CourseBuilder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireTeacherArea(`/app/teacher/courses/${id}`, ["teacher", "teacher_team", "admin", "academy"]);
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
  // محاضرات الكورس بترتيبها، عشان موعد النزول يتحسب بالترتيب ده.
  const courseLectures = all<any>(
    `SELECT l.id, l.title FROM lectures l JOIN course_units u ON u.id = l.unit_id
      WHERE u.course_id = ? ORDER BY u.position, l.position, l.id`, course.id
  );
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
            {readOnlyNote || (!perms.owner && !perms.admin) ? null : <form action={toggleCoursePublishAction}>
              <input type="hidden" name="courseId" value={course.id} />
              <SubmitButton className={course.status === "published" ? "btn btn-outline btn-sm" : "btn btn-primary btn-sm"}>
                {course.status === "published" ? "إلغاء النشر" : "نشر الكورس"}
              </SubmitButton>
            </form>}
          </>
        }
      />
      <SaveBanner saved={sp.saved} />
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
                    <div key={l.id} className="lec-row">
                      <Link href={`/app/teacher/lectures/${l.id}`} className="small strong lec-title">{l.title}</Link>
                      <span className="lec-acts">
                        <StatusBadge value={l.is_published ? "published" : "draft"} text={l.is_published ? "منشورة" : "مسودة"} />
                        {readOnlyNote ? null : (
                        <form action={toggleLecturePublishAction}>
                          <input type="hidden" name="lectureId" value={l.id} />
                          <SubmitButton className="btn btn-outline btn-sm">{l.is_published ? "إخفاء" : "نشر"}</SubmitButton>
                        </form>)}
                        {readOnlyNote ? null : (
                        <form action={deleteLectureAction}>
                          <input type="hidden" name="lectureId" value={l.id} />
                          <SubmitButton className="btn btn-ghost btn-sm btn-danger-text" confirm="حذف المحاضرة وكل محتواها؟">حذف</SubmitButton>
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

          {readOnlyNote ? null : <section className="card card-pad">
            <div className="row between wrap gap-8">
              <h3 style={{ fontSize: "1rem" }}>غلاف الكورس</h3>
              <span className="xs muted">بيظهر في الاكتشاف وكورساتي وصفحة الكورس</span>
            </div>
            <form action={saveCourseCoverAction} className="stack gap-12" style={{ marginTop: 12 }}>
              <input type="hidden" name="courseId" value={course.id} />
              <div className="row wrap gap-12">
                <label className="stack gap-6" style={{ cursor: "pointer" }}>
                  <input type="radio" name="cover" value="none" defaultChecked={!coverKeyOf(course.cover_svg)} />
                  <span className="xs muted" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 132, height: 66, borderRadius: 10, border: "1px dashed var(--line)" }}>بدون غلاف</span>
                  <span className="xs muted">الافتراضي</span>
                </label>
                {coverPresets(toneForSubjectId(course.subject_id)).map((c) => (
                  <label key={c.key} className="stack gap-6" style={{ cursor: "pointer" }}>
                    <input type="radio" name="cover" value={c.key} defaultChecked={coverKeyOf(course.cover_svg) === c.key} />
                    <span style={{ display: "block", width: 132, height: 66, borderRadius: 10, overflow: "hidden", border: "1px solid var(--line)" }} dangerouslySetInnerHTML={{ __html: c.svg }} />
                    <span className="xs muted">{c.label}</span>
                  </label>
                ))}
              </div>
              <SubmitButton className="btn btn-outline btn-sm">حفظ الغلاف</SubmitButton>
            </form>
          </section>}

          {readOnlyNote ? null : <section className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>إعدادات الكورس</h3>
            <form action={updateCourseAction} className="form-grid-1" style={{ marginTop: 10 }}>
              <input type="hidden" name="courseId" value={course.id} />
              <label className="field"><span className="label">الاسم</span><input className="input" name="title" defaultValue={course.title} /></label>
              <label className="field"><span className="label">الوصف</span><textarea className="textarea" name="description" defaultValue={course.description} /></label>
              <AcademicFields
                systems={systems().map((x) => ({ id: x.id, name_ar: x.name_ar }))}
                grades={grades().map((g) => ({ id: g.id, system_id: g.system_id, name_ar: g.name_ar }))}
                branches={branches().map((b) => ({ id: b.id, grade_level_id: b.grade_level_id, name_ar: b.name_ar }))}
                subjects={subjects().map((x) => ({ id: x.id, system_id: x.system_id, name_ar: x.name_ar }))}
                defaults={{
                  systemId: course.education_system_id ?? null,
                  gradeId: course.grade_level_id ?? null,
                  branchId: course.branch_id ?? null,
                  subjectId: course.subject_id ?? null,
                }}
              />
              <div className="form-grid">
                <label className="field"><span className="label">نوع السعر</span>
                  <StyledSelect className="select" name="pricing_type" defaultValue={course.pricing_type}>
                    <option value="free">مجاني</option><option value="one_time">دفعة واحدة</option>
                    <option value="monthly">شهري</option><option value="term">بالترم</option><option value="yearly">سنوي</option>
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">السعر (ج.م)</span><ArabicNumberInput name="price" defaultValue={Math.round(course.price_cents / 100)} /></label>
                <label className="field"><span className="label">الخصم (من 0 لـ 99)</span>
                  <ArabicNumberInput name="discount" defaultValue={course.discount_pct ?? 0} />
                  <span className="xs muted">{(() => { const pr = discountedPrice(course.price_cents, course.discount_pct); return pr.hasDiscount ? <>الطالب بيدفع <Price cents={pr.final * 100} /> بدل <Price cents={pr.base * 100} /></> : "السعر النهائي بيتحسب من النسبة، مش بيتكتب."; })()}</span>
                </label>
                {planAllows(course.teacher_user_id, "course_colors") ? (
                  <label className="field"><span className="label">شكل المشغّل</span>
                    <StyledSelect className="select" name="player_skin" defaultValue={(course as any).player_skin ?? "default"}>
                      <option value="default">الأساسي</option>
                      <option value="cinema">سينما (شاشة داكنة)</option>
                      <option value="paper">ورق (فاتح)</option>
                    </StyledSelect>
                    <span className="xs muted">الشكلين التانيين بيتفتحوا مع قوالب الكورسات.</span>
                  </label>
                ) : (
                  <label className="field"><span className="label">شكل المشغّل</span>
                    <span className="xs muted">الأساسي. «سينما» و«ورق» بيتفتحوا مع قوالب الكورسات.</span>
                  </label>
                )}
                <label className="field"><span className="label">قالب المشغّل</span>
                  <StyledSelect className="select" name="player_layout" defaultValue={(course as any).player_layout ?? "clean"}>
                    {PLAYER_LAYOUTS.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
                  </StyledSelect>
                  <span className="xs muted">{PLAYER_LAYOUTS.find((l) => l.key === ((course as any).player_layout ?? "clean"))?.hint}</span>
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
              {students.length === 0 ? <Empty icon={<Users size={22} />} title="مفيش طلاب لسه" hint="أول ما طالب يشترك في الكورس، اسمه ومتابعته هيظهروا هنا." /> : students.map((s) => (
                <div key={s.id} className="row between gap-8 small">
                  <span>{s.full_name}</span>
                  <span className="xs muted mono">{s.phone}</span>
                </div>
              ))}
            </div>
            <p className="xs muted" style={{ marginTop: 8 }}>أرقام الهواتف تظهر للمدرس فقط لأغراض المتابعة.</p>
          </section>

        </div>

        <div className="stack gap-16">
          {readOnlyNote ? null : <section className="card card-pad">
            <div className="row between wrap gap-8">
              <h3 style={{ fontSize: "1rem" }}>جدول النزول</h3>
              <span className="xs muted">المحاضرات بتنزل بالترتيب على الأيام والأوقات دي</span>
            </div>
            <div className="stack gap-10" style={{ marginTop: 12 }}>
              {scheduleSlots(course.id).length ? (
                <div className="stack gap-6">
                  {scheduleSlots(course.id).map((slot: any) => (
                    <form key={slot.id} action={removeScheduleSlotAction} className="row between gap-8 soft-panel">
                      <input type="hidden" name="courseId" value={course.id} />
                      <input type="hidden" name="slotId" value={slot.id} />
                      <span className="small">{WEEKDAYS[slot.weekday]}, {formatTime(slot.time_hhmm)}</span>
                      <SubmitButton className="btn btn-ghost btn-sm">حذف</SubmitButton>
                    </form>
                  ))}
                </div>
              ) : <p className="xs muted">مفيش جدول، المحاضرات مفتوحة على طول.</p>}
              <form action={addScheduleSlotAction} className="row gap-8 wrap" style={{ alignItems: "end" }}>
                <input type="hidden" name="courseId" value={course.id} />
                <label className="field"><span className="label">اليوم</span>
                  <StyledSelect className="select" name="weekday" defaultValue="6">
                    {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">الوقت</span>
                  <select className="input" name="time" defaultValue="18:00" aria-label="وقت النزول">
                    {HALF_HOURS.map((hhmm) => (
                      <option key={hhmm} value={hhmm}>{formatTime(hhmm)}</option>
                    ))}
                  </select>
                </label>
                <SubmitButton className="btn btn-outline">إضافة للجدول</SubmitButton>
              </form>
              <form action={saveReleaseAllAction} className="row gap-8 wrap" style={{ alignItems: "end", borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <input type="hidden" name="courseId" value={course.id} />
                <label className="field"><span className="label">موعد نزول شامل للكورس (اختياري)</span>
                  <DateField name="releaseAll" placeholder="يوم النزول" defaultValue={(course as any).release_all_at ?? undefined} />
                </label>
                <SubmitButton className="btn btn-outline btn-sm">حفظ الموعد الشامل</SubmitButton>
              </form>
            </div>
          </section>}
          {readOnlyNote ? null : <section className="card card-pad">
            <div className="row between wrap gap-8">
              <h3 style={{ fontSize: "1rem" }}>مواعيد المحاضرات</h3>
              <span className="xs muted">تقدر تعدّل محاضرة لوحدها أو ترجّعها للجدول</span>
            </div>
            <div className="stack gap-8" style={{ marginTop: 12 }}>
              {courseLectures.length === 0 ? <p className="xs muted">مفيش محاضرات بعد.</p> : courseLectures.map((lec, i) => {
                const rel = releaseAtFor(course, lec.id, i + 1);
                return (
                  <div key={lec.id} className="soft-panel stack gap-6">
                    <div className="row between wrap gap-8">
                      <span className="small strong">{lec.title}</span>
                      <span className="xs muted">
                        {rel.at ? `تنزل ${whenLabel(rel.at)}` : "مفتوحة على طول"}
                        {rel.source === "override" ? " · تعديل فردي" : rel.source === "all" ? " · الموعد الشامل" : rel.source === "schedule" ? " · الجدول" : ""}
                      </span>
                    </div>
                    <div className="row gap-6 wrap" style={{ alignItems: "end" }}>
                      <form action={setLectureReleaseAction} className="row gap-6 wrap" style={{ alignItems: "end" }}>
                        <input type="hidden" name="courseId" value={course.id} />
                        <input type="hidden" name="lectureId" value={lec.id} />
                        <label className="field"><span className="label">موعد خاص</span>
                          <DateField name="releaseDay" placeholder="اختار يوم" defaultValue={rel.source === "override" ? rel.at ?? undefined : undefined} />
                        </label>
                        <SubmitButton className="btn btn-ghost btn-sm">حفظ</SubmitButton>
                      </form>
                      {rel.source === "override" ? (
                        <form action={resetLectureReleaseAction}>
                          <input type="hidden" name="courseId" value={course.id} />
                          <input type="hidden" name="lectureId" value={lec.id} />
                          <SubmitButton className="btn btn-ghost btn-sm">رجّعها للجدول</SubmitButton>
                        </form>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>}


          <section className="card card-pad" id="support">
            <div className="row between gap-8">
              <h3 style={{ fontSize: "1rem" }}>دعم الكورس</h3>
              <span className="pill">{countN(courseTickets.length, "question")}</span>
            </div>
            <p className="xs muted" style={{ marginTop: 4 }}>
              أسئلة الطلاب من صفحة الكورس بتوصلك في صفحة الرسايل، وبتظهر للطالب في نفس الصفحة، ودعم نِلِمّها للحساب والتطبيق منفصل عنه.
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
            <h3 style={{ fontSize: "1rem" }}>فتح عنصر لطالب</h3> {readOnlyNote ? null : (
            <form action={manualUnlockAction} className="form-grid-1" style={{ marginTop: 8 }}>
              <input type="hidden" name="courseId" value={course.id} />
              <label className="field"><span className="label">رقم هاتف الطالب</span><input className="input mono" name="phone" placeholder="رقم الموبايل" required /></label>
              <label className="field"><span className="label">نوع العنصر</span>
                <StyledSelect className="select" name="scopeType" defaultValue="section">
                  <option value="section">قسم محاضرة</option><option value="item">عنصر محتوى</option>
                </StyledSelect>
              </label>
              <label className="field"><span className="label">معرف العنصر</span><input className="input mono" name="scopeId" required placeholder="انسخه من صفحة المحاضرة" /></label>
              <SubmitButton className="btn btn-outline btn-sm">افتح العنصر</SubmitButton>
            </form>)}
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
              {assessments.length === 0 ? <Empty icon={<ClipboardCheck size={22} />} title="مفيش تقييمات لسه" hint="اعمل أول واجب أو امتحان من الفورم اللي فوق، وهيتصحح لوحده." /> : assessments.map((a) => (
                <Link key={a.id} href={`/app/teacher/assessments/${a.id}`} className="soft-panel row between gap-8 hoverable">
                  <span className="small strong">{a.title}</span>
                  <StatusBadge value={a.status} />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
