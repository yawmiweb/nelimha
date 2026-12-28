"use server";
import { recordSale } from "@/lib/wallet";
import { TEACHER_WAITING_MSG, teacherApproved } from "@/lib/review";
import { redirect } from "next/navigation";
import { savedParam } from "@/lib/save";
import { revalidatePath } from "next/cache";
import { AppError, assertCourseManager, assertCourseOwner, getCourseRow, requireTeacherArea } from "@/lib/access";
import { all, get, id, nowIso, run, tx } from "@/lib/db";
import { audit, notify } from "@/lib/system";
import { checkCourse, emailError, firstError, passwordError, normalizePhone, phoneError } from "@/lib/validate";
import { cairoToIso } from "@/lib/tz";
import { saveUpload, saveBuffer, trySaveUpload } from "@/lib/media";
import { planAllows, planLimits, studentLimitBlock, readOnlyBlock } from "@/lib/plans";
import { ar } from "@/lib/format";
import { normalizeSpecialties, specialtyLabels } from "@/lib/specialties";
import { hashPassword } from "@/lib/auth";
import { courseNodes } from "@/lib/contentTree";
import { createNode, deleteNode, moveNode } from "@/lib/contentTree";
import { ensureItemNode } from "@/lib/nodes";
import { releaseBytes, storageRoomError } from "@/lib/storage";
import { deleteAssetIfUnused } from "@/lib/assetCleanup";
import { parseChapters } from "@/lib/chapters";
import {
  createAssessment, ingestPdfAsQuestions, ingestPastedQuestions, addBlankQuestion, deleteQuestion, mergeQuestions,
  splitQuestion, moveQuestion, setCorrectKey, updateSettings, publishAssessment, startNewVersion,
  validateForPublish, parseSettings, getAssessment, questionsOf,
} from "@/lib/assessment";

async function teacherUser() {
  return requireTeacherArea("/app/teacher", ["teacher", "teacher_team", "admin", "academy"]);
}

function courseOrThrow(courseId: string) {
  const course = getCourseRow(courseId);
  if (!course) throw new AppError("الكورس غير موجود", 404);
  return course;
}

/** بيحدّث وقت آخر تعديل على المحاضرة، ده اللي بيتعرض للمدرس كحالة حفظ. */
function touchLecture(lectureId: string) {
  if (!lectureId) return;
  run(`UPDATE lectures SET updated_at = ? WHERE id = ?`, nowIso(), lectureId);
}

/* ---------- الكورسات ---------- */
export async function createCourseAction(formData: FormData) {
  const user = await teacherUser();
  const problems = checkCourse(formData);
  if (problems.length) {
    const { error, field } = firstError(problems);
    redirect(`/app/teacher/courses?error=${encodeURIComponent(error!)}&field=${encodeURIComponent(field!)}`);
  }
  // حد الكورسات من خطة المدرس: بيتقري في كل طلب، فتغيير الخطة بيسري على طول.
  const limits = planLimits(user.id);
  if (limits.courses !== null) {
    const owned = get<{ c: number }>(`SELECT COUNT(*) AS c FROM courses WHERE teacher_user_id = ? AND status != 'archived'`, user.id);
    if (Number(owned?.c ?? 0) >= limits.courses) {
      redirect(`/app/teacher/courses?error=${encodeURIComponent(`خطتك «${limits.planName}» بتسمح بـ ${ar(limits.courses)} كورسات. شيل كورس أو تواصل مع إدارة المنصة.`)}`);
    }
  }
  const title = String(formData.get("title") ?? "").trim();
  const courseId = id("crs");
  const slug = `${title.replace(/\s+/g, "-").slice(0, 40)}-${courseId.slice(-6)}`;
  run(`INSERT INTO courses (id, teacher_user_id, academy_user_id, title, slug, description, education_system_id, academic_year_id, grade_level_id, branch_id, subject_id, pricing_type, price_cents, status, theme_key, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    courseId, user.id, user.primary_role === "academy" ? user.id : null, title, slug,
    String(formData.get("description") ?? ""), String(formData.get("system_id") ?? "") || null,
    String(formData.get("year_id") ?? "") || null, String(formData.get("grade_id") ?? "") || null,
    String(formData.get("branch_id") ?? "") || null, String(formData.get("subject_id") ?? "") || null,
    String(formData.get("pricing_type") ?? "one_time"), Math.round(Number(formData.get("price") ?? 0) * 100),
    "draft", String(formData.get("theme_key") ?? "clean"), nowIso());
  audit(user.actorId, "course.create", "course", courseId, { title });
  redirect(`/app/teacher/courses/${courseId}`);
}

export async function saveCourseCoverAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  const { coverByKey } = await import("@/lib/covers");
  const { toneForSubjectId } = await import("@/lib/cover-tone");
  const key = String(formData.get("cover") ?? "");
  // «بدون غلاف» بيرجّع الرسم المولّد الافتراضي.
  const preset = key === "none" ? null : coverByKey(key, toneForSubjectId(course.subject_id));
  if (key !== "none" && !preset) redirect(`/app/teacher/courses/${courseId}?error=` + encodeURIComponent("اختار غلاف من المعروض"));
  const wrote = run(`UPDATE courses SET cover_svg = ? WHERE id = ?`, preset ? preset.svg : null, courseId).changes;
  audit(user.actorId, "course.cover", "course", courseId, { title: course.title, cover: preset?.key ?? "بدون" });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  revalidatePath("/courses");
  redirect(`/app/teacher/courses/${courseId}?${savedParam(wrote)}`);
}

/** جدول النزول: إضافة/حذف خانة، موعد شامل، وتعديل فردي لمحاضرة. */
export async function addScheduleSlotAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  const weekday = Number(formData.get("weekday"));
  const time = String(formData.get("time") ?? "").trim();
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) redirect(`/app/teacher/courses/${courseId}?error=` + encodeURIComponent("اختار يوم صحيح"));
  if (!/^\d{2}:\d{2}$/.test(time)) redirect(`/app/teacher/courses/${courseId}?error=` + encodeURIComponent("اكتب الوقت بصيغة الساعة:الدقيقة"));
  run(`INSERT INTO course_schedule_slots (id, course_id, weekday, time_hhmm, created_at) VALUES (?,?,?,?,?)`, id("slot"), courseId, weekday, time, nowIso());
  // العمود بيتضاف بالترحيل؛ لو لسه مش موجود الحفظ مايقفش
  try { run(`UPDATE courses SET schedule_enabled = 1 WHERE id = ?`, courseId); } catch { /* */ }
  audit(user.actorId, "course.schedule", "course", courseId, { title: course.title });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

export async function removeScheduleSlotAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  const slotId = String(formData.get("slotId") ?? "");
  const slot = get<any>(`SELECT id FROM course_schedule_slots WHERE id = ? AND course_id = ?`, slotId, courseId);
  if (!slot) redirect(`/app/teacher/courses/${courseId}?error=` + encodeURIComponent("الخانة مش موجودة"));
  run(`DELETE FROM course_schedule_slots WHERE id = ?`, slotId);
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

export async function saveReleaseAllAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  const day = String(formData.get("releaseAll") ?? "").trim();
  const time = String(formData.get("releaseAllTime") ?? "").trim();
  const value = day ? (/^\d{2}:\d{2}$/.test(time) ? `${day}T${time}:00` : day) : null;
  try { run(`UPDATE courses SET release_all_at = ? WHERE id = ?`, value, courseId); } catch { /* */ }
  audit(user.actorId, "course.release_all", "course", courseId, { title: course.title });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

export async function setLectureReleaseAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  const lectureId = String(formData.get("lectureId") ?? "");
  const lecture = get<any>(`SELECT l.id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ? AND u.course_id = ?`, lectureId, courseId);
  if (!lecture) redirect(`/app/teacher/courses/${courseId}?error=` + encodeURIComponent("المحاضرة مش في الكورس ده"));
  const day = String(formData.get("releaseDay") ?? "").trim();
  const time = String(formData.get("releaseTime") ?? "").trim();
  const value = day ? (/^\d{2}:\d{2}$/.test(time) ? `${day}T${time}:00` : day) : null;
  run(`INSERT INTO lecture_release_overrides (lecture_id, release_at, created_at) VALUES (?,?,?)
       ON CONFLICT(lecture_id) DO UPDATE SET release_at = excluded.release_at`, lectureId, value, nowIso());
  audit(user.actorId, "lecture.release", "lecture", lectureId, { title: course.title });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

export async function resetLectureReleaseAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  const lectureId = String(formData.get("lectureId") ?? "");
  run(`DELETE FROM lecture_release_overrides WHERE lecture_id = ?`, lectureId);
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

export async function updateCourseAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "manage");
  { const ro = readOnlyBlock(course.teacher_user_id, course.id); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  // الخصم نسبة مئوية بس (0 إلى 99)، والسعر النهائي بيتحسب مش بيتكتب.
  const discountPct = Math.min(99, Math.max(0, Math.round(Number(String(formData.get("discount") ?? "0").replace(/[0-9]/g, (d) => String("0123456789".indexOf(d)))) || 0)));
  // شكل المشغّل: الأساسي مفتوح للكل، والاتنين التانيين بيتفتحوا مع سمات/قوالب الكورسات.
  const SKINS = ["default", "cinema", "paper"];
  const wanted = String(formData.get("player_skin") ?? "default");
  const skin = SKINS.includes(wanted) && (wanted === "default" || planAllows(course.teacher_user_id, "course_colors")) ? wanted : (course.player_skin ?? "default");
  // قالب المشغّل: التلاتة متاحين لكل مدرس، مفيش قالب مدفوع.
  const layoutWanted = String(formData.get("player_layout") ?? "clean");
  const layout = ["clean", "cinema", "study"].includes(layoutWanted) ? layoutWanted : ((course as any).player_layout ?? "clean");
  const wrote = run(`UPDATE courses SET title = ?, description = ?, pricing_type = ?, price_cents = ?, discount_pct = ?, theme_key = ?, player_skin = ?, player_layout = ?, subject_id = ?, grade_level_id = ?, branch_id = ? WHERE id = ?`,
    String(formData.get("title") ?? course.title), String(formData.get("description") ?? ""),
    String(formData.get("pricing_type") ?? course.pricing_type), Math.round(Number(formData.get("price") ?? 0) * 100), discountPct,
    String(formData.get("theme_key") ?? course.theme_key), skin, layout, String(formData.get("subject_id") ?? "") || null,
    String(formData.get("grade_id") ?? "") || null, String(formData.get("branch_id") ?? "") || null, courseId).changes;
  audit(user.actorId, "course.update", "course", courseId, { title: String(formData.get("title") ?? course.title) });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?${savedParam(wrote)}`);
}

export async function toggleCoursePublishAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  // النشر/إلغاء النشر لصاحب الكورس أو الإدارة، مش لعضو الفريق بصلاحية المحتوى.
  assertCourseOwner(user, course);
  { const ro = readOnlyBlock(courseOrThrow(String(formData.get("courseId") ?? "")).teacher_user_id, String(formData.get("courseId") ?? "")); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  let wrote = 1;
  if (course.status === "published") {
    wrote = run(`UPDATE courses SET status = 'draft' WHERE id = ?`, courseId).changes;
    audit(user.actorId, "course.unpublish", "course", courseId, {});
  } else {
    const teacherProfile = get<any>(`SELECT status FROM teacher_profiles WHERE user_id = ?`, course.teacher_user_id);
    const academyProfile = course.academy_user_id ? get<any>(`SELECT status FROM academy_profiles WHERE user_id = ?`, course.academy_user_id) : null;
    const approved = teacherProfile?.status === "approved" || academyProfile?.status === "approved" || user.primary_role === "admin";
    if (!approved) redirect(`/app/teacher/courses/${courseId}?error=${encodeURIComponent("لا يمكن نشر الكورس قبل اعتماد حساب المدرس أو الفريلانسر.")}`);
    const lectures = get<any>(`SELECT COUNT(*) c FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? AND l.is_published = 1`, courseId)?.c ?? 0;
    if (lectures === 0) redirect(`/app/teacher/courses/${courseId}?error=${encodeURIComponent("أضف محاضرة منشورة واحدة على الأقل قبل النشر.")}`);
    // كورس مدفوع من غير طريقة دفع = معروض للبيع ومش قابل للشراء.
    if (Number(course.price_cents ?? 0) > 0) {
      const methods = get<any>(`SELECT COUNT(*) c FROM teacher_payment_methods WHERE teacher_user_id = ? AND is_active = 1`, course.teacher_user_id)?.c ?? 0;
      if (methods === 0) redirect(`/app/teacher/courses/${courseId}?error=${encodeURIComponent("أضف طريقة دفع واحدة على الأقل قبل نشر كورس مدفوع، عشان الطالب يعرف يحوّل إزاي.")}`);
    }
    wrote = run(`UPDATE courses SET status = 'published', published_at = ? WHERE id = ?`, nowIso(), courseId).changes;
    audit(user.actorId, "course.publish", "course", courseId, { lectures });
  }
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?${savedParam(wrote)}`);
}

/* ---------- الوحدات والمحاضرات ---------- */
export async function addUnitAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  assertCourseManager(user, courseOrThrow(courseId), "content");
  { const ro = readOnlyBlock(courseOrThrow(String(formData.get("courseId") ?? "")).teacher_user_id, String(formData.get("courseId") ?? "")); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  const title = String(formData.get("title") ?? "").trim() || "وحدة جديدة";
  const pos = (get<any>(`SELECT MAX(position) p FROM course_units WHERE course_id = ?`, courseId)?.p ?? 0) + 1;
  run(`INSERT INTO course_units (id, course_id, title, position) VALUES (?,?,?,?)`, id("unt"), courseId, title, pos);
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

export async function addLectureAction(formData: FormData) {
  const user = await teacherUser();
  const unitId = String(formData.get("unitId") ?? "");
  const unit = get<any>(`SELECT * FROM course_units WHERE id = ?`, unitId);
  if (!unit) throw new AppError("الوحدة غير موجودة", 404);
  const course = courseOrThrow(unit.course_id);
  assertCourseManager(user, course, "content");
  // الكورس بيتاخد من الوحدة نفسها: فورم المحاضرة مش بيبعت courseId،
  // والقراءة من الفورم كانت بتوقّع «الكورس غير موجود» على كل إضافة محاضرة.
  { const ro = readOnlyBlock(course.teacher_user_id, course.id); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  const title = String(formData.get("title") ?? "").trim() || "محاضرة جديدة";
  const pos = (get<any>(`SELECT MAX(position) p FROM lectures WHERE unit_id = ?`, unitId)?.p ?? 0) + 1;
  const lectureId = id("lec");
  run(`INSERT INTO lectures (id, unit_id, title, summary, position, is_published) VALUES (?,?,?,?,?,0)`, lectureId, unitId, title, "", pos);
  revalidatePath(`/app/teacher/courses/${unit.course_id}`);
  redirect(`/app/teacher/lectures/${lectureId}?saved=1`);
}

export async function addSectionAction(formData: FormData) {
  const user = await teacherUser();
  const lectureId = String(formData.get("lectureId") ?? "");
  const lecture = get<any>(`SELECT l.*, u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, lectureId);
  if (!lecture) throw new AppError("المحاضرة غير موجودة", 404);
  assertCourseManager(user, courseOrThrow(lecture.course_id), "content");
  const title = String(formData.get("title") ?? "").trim() || "قسم جديد";
  const pos = (get<any>(`SELECT MAX(position) p FROM lecture_sections WHERE lecture_id = ?`, lectureId)?.p ?? 0) + 1;
  run(`INSERT INTO lecture_sections (id, lecture_id, title, position, is_visible) VALUES (?,?,?,?,1)`, id("sec"), lectureId, title, pos);
  touchLecture(lectureId);
  revalidatePath(`/app/teacher/lectures/${lectureId}`);
  redirect(`/app/teacher/lectures/${lectureId}?saved=1`);
}

async function sectionForEdit(sectionId: string) {
  const user = await teacherUser();
  const row = get<any>(`SELECT s.*, u.course_id FROM lecture_sections s JOIN lectures l ON l.id = s.lecture_id
     JOIN course_units u ON u.id = l.unit_id WHERE s.id = ?`, sectionId);
  if (!row) throw new AppError("القسم غير موجود", 404);
  assertCourseManager(user, courseOrThrow(row.course_id), "content");
  return row;
}

/** إعادة تسمية قسم. */
export async function renameSectionAction(formData: FormData) {
  const sectionId = String(formData.get("sectionId") ?? "");
  const row = await sectionForEdit(sectionId);
  const title = String(formData.get("title") ?? "").trim();
  if (!title) redirect(`/app/teacher/lectures/${row.lecture_id}?error=${encodeURIComponent("اكتب اسم القسم")}`);
  const wrote = run(`UPDATE lecture_sections SET title = ? WHERE id = ?`, title, sectionId).changes;
  touchLecture(row.lecture_id);
  revalidatePath(`/app/teacher/lectures/${row.lecture_id}`);
  redirect(`/app/teacher/lectures/${row.lecture_id}?${savedParam(wrote)}`);
}

/** ترتيب الأقسام: فوق/تحت. */
export async function moveSectionAction(formData: FormData) {
  let moved = 0;
  const sectionId = String(formData.get("sectionId") ?? "");
  const dir = String(formData.get("dir") ?? "up") === "down" ? 1 : -1;
  const row = await sectionForEdit(sectionId);
  const list = all<any>(`SELECT * FROM lecture_sections WHERE lecture_id = ? ORDER BY position, title`, row.lecture_id);
  const idx = list.findIndex((s) => s.id === sectionId);
  const swapWith = list[idx + dir];
  if (swapWith) {
    tx(() => {
      moved = run(`UPDATE lecture_sections SET position = ? WHERE id = ?`, Number(swapWith.position), row.id).changes;
      moved += run(`UPDATE lecture_sections SET position = ? WHERE id = ?`, Number(row.position), swapWith.id).changes;
    });
    touchLecture(row.lecture_id);
  }
  revalidatePath(`/app/teacher/lectures/${row.lecture_id}`);
  redirect(`/app/teacher/lectures/${row.lecture_id}?${savedParam(moved)}`);
}

/** حذف قسم. لو فيه عناصر لازم يتأكد بالحقل force، والعناصر بتتحذف معاه. */
export async function deleteSectionAction(formData: FormData) {
  const sectionId = String(formData.get("sectionId") ?? "");
  const row = await sectionForEdit(sectionId);
  const items = all<any>(`SELECT id FROM content_items WHERE section_id = ?`, sectionId);
  const force = String(formData.get("force") ?? "") === "1";
  if (items.length > 0 && !force) {
    redirect(`/app/teacher/lectures/${row.lecture_id}?error=${encodeURIComponent("القسم فيه عناصر، أكّد الحذف من إعدادات القسم")}`);
  }
  let wrote = 0;
  tx(() => {
    for (const it of items) {
      run(`DELETE FROM lecture_nodes WHERE lecture_id = ? AND content_item_id = ?`, row.lecture_id, it.id);
      run(`DELETE FROM content_items WHERE id = ?`, it.id);
    }
    wrote = run(`DELETE FROM lecture_sections WHERE id = ?`, sectionId).changes;
  });
  touchLecture(row.lecture_id);
  revalidatePath(`/app/teacher/lectures/${row.lecture_id}`);
  redirect(`/app/teacher/lectures/${row.lecture_id}?${savedParam(wrote)}`);
}

export async function toggleLecturePublishAction(formData: FormData) {
  const user = await teacherUser();
  const lectureId = String(formData.get("lectureId") ?? "");
  const lecture = get<any>(`SELECT l.*, u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, lectureId);
  if (!lecture) throw new AppError("المحاضرة غير موجودة", 404);
  const lectureCourse = courseOrThrow(lecture.course_id);
  assertCourseManager(user, lectureCourse, "content");
  // فورم المحاضرة بيبعت lectureId بس، فالكورس بيتاخد من المحاضرة نفسها.
  { const ro = readOnlyBlock(lectureCourse.teacher_user_id, lectureCourse.id); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  // النشر بيتفتح بعد اعتماد المدرس، والإخفاء مسموح دايمًا.
  if (!lecture.is_published && user.primary_role !== "admin" && !teacherApproved(lectureCourse.teacher_user_id)) {
    redirect(`/app/teacher/lectures/${lectureId}?error=${encodeURIComponent(TEACHER_WAITING_MSG)}`);
  }
  const wrote = run(`UPDATE lectures SET is_published = ? WHERE id = ?`, lecture.is_published ? 0 : 1, lectureId).changes;
  revalidatePath(`/app/teacher/lectures/${lectureId}`);
  redirect(`/app/teacher/lectures/${lectureId}?${savedParam(wrote)}`);
}

export async function deleteLectureAction(formData: FormData) {
  const user = await teacherUser();
  const lectureId = String(formData.get("lectureId") ?? "");
  const lecture = get<any>(`SELECT l.*, u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, lectureId);
  if (!lecture) return;
  const lectureCourse = courseOrThrow(lecture.course_id);
  assertCourseManager(user, lectureCourse, "content");
  { const ro = readOnlyBlock(lectureCourse.teacher_user_id, lectureCourse.id); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  const wrote = run(`DELETE FROM lectures WHERE id = ?`, lectureId).changes;
  revalidatePath(`/app/teacher/courses/${lecture.course_id}`);
  redirect(`/app/teacher/courses/${lecture.course_id}?${savedParam(wrote)}`);
}

/* ---------- عناصر المحتوى ---------- */
export async function addItemAction(formData: FormData) {
  const user = await teacherUser();
  const sectionId = String(formData.get("sectionId") ?? "");
  const section = get<any>(`SELECT s.*, l.id AS lecture_id, u.course_id FROM lecture_sections s
     JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id WHERE s.id = ?`, sectionId);
  if (!section) throw new AppError("القسم غير موجود", 404);
  const course = courseOrThrow(section.course_id);
  assertCourseManager(user, course, "content");
  const type = String(formData.get("type") ?? "video_youtube");
  const title = String(formData.get("title") ?? "").trim() || "عنصر جديد";
  const pos = (get<any>(`SELECT MAX(position) p FROM content_items WHERE section_id = ?`, sectionId)?.p ?? 0) + 1;
  let payload: any = {};
  let assetId: string | null = null;
  let assessmentId: string | null = null;

  if (type === "video_youtube" || type === "link") {
    const url = String(formData.get("url") ?? "").trim();
    if (!url) redirect(`/app/teacher/lectures/${section.lecture_id}?error=${encodeURIComponent("أضف رابطًا صحيحًا")}`);
    if (type === "video_youtube") {
      const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
      if (!m) redirect(`/app/teacher/lectures/${section.lecture_id}?error=${encodeURIComponent("رابط يوتيوب غير صالح")}`);
      // كورس مدفوع + فيديو يوتيوب = درس مش محمي. لازم المدرس يأكد إنه فاهم قبل الحفظ.
      const paid = Number(course.price_cents ?? 0) > 0;
      const ack = String(formData.get("yt_ack") ?? "") === "1";
      if (paid && !ack) {
        redirect(`/app/teacher/lectures/${section.lecture_id}?error=${encodeURIComponent("ده كورس مدفوع: فيديو يوتيوب بيبقى قابل للتحميل والانتشار ومش محمي زي الفيديو اللي عندنا. علّم على «فاهم ومسؤول» قبل الحفظ، أو ارفع الفيديو عندنا.")}`);
      }
      payload = { video_id: m![1], url };
    } else payload = { url };
  } else if (["pdf", "image", "video_file"].includes(type)) {
    const uploaded = await trySaveUpload(formData.get("file") as File | null, { ownerId: user.id, policy: "course", courseId: course.id });
    if (uploaded.error) redirect(`/app/teacher/lectures/${section.lecture_id}?error=${encodeURIComponent(uploaded.error)}`);
    const asset = uploaded.asset;
    if (!asset) redirect(`/app/teacher/lectures/${section.lecture_id}?error=${encodeURIComponent("ارفع الملف المطلوب")}`);
    assetId = asset!.id;
    payload = { pages: asset!.page_count, size: asset!.byte_size };
  } else if (type === "announcement") {
    payload = { body: String(formData.get("body") ?? "") };
  } else if (type === "assessment") {
    const created = createAssessment({
      courseId: course.id, teacherId: course.teacher_user_id, lectureId: section.lecture_id,
      title, kind: String(formData.get("kind") ?? "homework"), templateKey: String(formData.get("template") ?? "classic"),
    });
    assessmentId = created.assessmentId;
    const assessItemId = id("itm");
    run(`INSERT INTO content_items (id, section_id, type, title, position, is_visible, payload_json, assessment_id, created_at)
         VALUES (?,?,?,?,?,1,?,?,?)`, assessItemId, sectionId, type, title, pos, "{}", assessmentId, nowIso());
    ensureItemNode(sectionId, assessItemId);
    revalidatePath(`/app/teacher/lectures/${section.lecture_id}`);
    redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
  }

  const newItemId = id("itm");
  run(`INSERT INTO content_items (id, section_id, type, title, position, is_visible, payload_json, media_asset_id, created_at)
       VALUES (?,?,?,?,?,1,?,?,?)`, newItemId, sectionId, type, title, pos, JSON.stringify(payload), assetId, nowIso());
  ensureItemNode(sectionId, newItemId);
  audit(user.actorId, "content.add", "section", sectionId, { type, title });
  revalidatePath(`/app/teacher/lectures/${section.lecture_id}`);
  redirect(`/app/teacher/lectures/${section.lecture_id}?saved=1`);
}

/** إنشاء واجب/امتحان من صفحة الكورس مباشرة، بعدها يرفع المدرس الـ PDF من داخل التقييم */
export async function createCourseAssessmentAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "exams");
  const title = String(formData.get("title") ?? "").trim();
  if (!title) redirect(`/app/teacher/courses/${courseId}?error=${encodeURIComponent("اكتب اسم الواجب أو الامتحان")}`);
  const created = createAssessment({
    courseId, teacherId: course.teacher_user_id, title,
    kind: String(formData.get("kind") ?? "homework"),
  });
  audit(user.actorId, "assessment.create", "assessment", created.assessmentId, { title });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/assessments/${created.assessmentId}?saved=1`);
}

/** «اقفل اللي بعده لحد ما الطالب يخلّصه»، على الواجب والامتحان بس. */
export async function toggleItemGateAction(formData: FormData) {
  const user = await teacherUser();
  const itemId = String(formData.get("itemId") ?? "");
  const next = String(formData.get("next") ?? "0") === "1" ? 1 : 0;
  const item = get<any>(`SELECT * FROM content_items WHERE id = ?`, itemId);
  if (!item) throw new AppError("العنصر غير موجود", 404);
  const section = get<any>(`SELECT * FROM lecture_sections WHERE id = ?`, item.section_id);
  const lecture = get<any>(`SELECT * FROM lectures WHERE id = ?`, section?.lecture_id);
  const unit = get<any>(`SELECT * FROM course_units WHERE id = ?`, lecture?.unit_id);
  const course = courseOrThrow(String(unit?.course_id ?? ""));
  assertCourseManager(user, course, "content");
  const wrote = run(`UPDATE lecture_nodes SET unlocks_next = ? WHERE lecture_id = ? AND content_item_id = ?`, next, lecture.id, itemId).changes;
  touchLecture(lecture.id);
  revalidatePath(`/app/teacher/lectures/${lecture.id}`);
  redirect(`/app/teacher/lectures/${lecture.id}?${savedParam(wrote)}`);
}

/* ---------- أجزاء الفيديو (النقط على شريط التقدم) ---------- */
function parseClock(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  const parts = t.split(":").map((x) => Number(x));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

async function chapterItem(itemId: string) {
  const user = await teacherUser();
  const item = get<any>(`SELECT * FROM content_items WHERE id = ?`, itemId);
  if (!item) throw new AppError("العنصر غير موجود", 404);
  const section = get<any>(`SELECT * FROM lecture_sections WHERE id = ?`, item.section_id);
  const lecture = get<any>(`SELECT * FROM lectures WHERE id = ?`, section?.lecture_id);
  const unit = get<any>(`SELECT * FROM course_units WHERE id = ?`, lecture?.unit_id);
  const course = courseOrThrow(String(unit?.course_id ?? ""));
  assertCourseManager(user, course, "content");
  return { item, lecture, course };
}

export async function addChapterAction(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  const { item, lecture } = await chapterItem(itemId);
  if (item.type !== "video_youtube" && item.type !== "video_file") {
    throw new AppError("الأجزاء على الفيديو بس", 400);
  }
  const title = String(formData.get("title") ?? "").trim();
  const start = parseClock(String(formData.get("start") ?? ""));
  if (!title) redirect(`/app/teacher/lectures/${lecture.id}?error=${encodeURIComponent("اكتب اسم الجزء")}`);
  if (start === null) redirect(`/app/teacher/lectures/${lecture.id}?error=${encodeURIComponent("اكتب وقت الجزء زي 12:30 أو 750")}`);
  const pos = Number(get<any>(`SELECT MAX(position) p FROM video_chapters WHERE content_item_id = ?`, itemId)?.p ?? 0) + 1;
  run(`INSERT INTO video_chapters (id, content_item_id, title, start_sec, end_sec, position) VALUES (?,?,?,?,NULL,?)`,
    id("chp"), itemId, title, start, pos);
  touchLecture(lecture.id);
  revalidatePath(`/app/teacher/lectures/${lecture.id}`);
  redirect(`/app/teacher/lectures/${lecture.id}?saved=1`);
}

export async function deleteChapterAction(formData: FormData) {
  const chapterId = String(formData.get("chapterId") ?? "");
  const row = get<any>(`SELECT * FROM video_chapters WHERE id = ?`, chapterId);
  if (!row) throw new AppError("الجزء غير موجود", 404);
  const { lecture } = await chapterItem(String(row.content_item_id));
  const wrote = run(`DELETE FROM video_chapters WHERE id = ?`, chapterId).changes;
  touchLecture(lecture.id);
  revalidatePath(`/app/teacher/lectures/${lecture.id}`);
  redirect(`/app/teacher/lectures/${lecture.id}?${savedParam(wrote)}`);
}

export async function moveChapterAction(formData: FormData) {
  let moved = 0;
  const chapterId = String(formData.get("chapterId") ?? "");
  const dir = String(formData.get("dir") ?? "up") === "down" ? 1 : -1;
  const row = get<any>(`SELECT * FROM video_chapters WHERE id = ?`, chapterId);
  if (!row) throw new AppError("الجزء غير موجود", 404);
  const { lecture } = await chapterItem(String(row.content_item_id));
  const list = all<any>(`SELECT * FROM video_chapters WHERE content_item_id = ? ORDER BY position, start_sec`, row.content_item_id);
  const idx = list.findIndex((c) => c.id === chapterId);
  const swapWith = list[idx + dir];
  if (swapWith) {
    tx(() => {
      moved = run(`UPDATE video_chapters SET position = ? WHERE id = ?`, Number(swapWith.position), row.id).changes;
      moved += run(`UPDATE video_chapters SET position = ? WHERE id = ?`, Number(row.position), swapWith.id).changes;
    });
    touchLecture(lecture.id);
  }
  revalidatePath(`/app/teacher/lectures/${lecture.id}`);
  redirect(`/app/teacher/lectures/${lecture.id}?${savedParam(moved)}`);
}

export async function deleteItemAction(formData: FormData) {
  const user = await teacherUser();
  const itemId = String(formData.get("itemId") ?? "");
  const item = get<any>(`SELECT i.*, s.lecture_id, u.course_id FROM content_items i JOIN lecture_sections s ON s.id = i.section_id
     JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id WHERE i.id = ?`, itemId);
  if (!item) return;
  assertCourseManager(user, courseOrThrow(item.course_id), "content");
  run(`DELETE FROM lecture_nodes WHERE lecture_id = ? AND content_item_id = ?`, item.lecture_id, itemId);
  const wrote = run(`DELETE FROM content_items WHERE id = ?`, itemId).changes;
  // الملف المرفوع بيتحذف مع العنصر ومساحته بترجع، لكن بشرط إن مفيش حاجة تانية
  // بتستخدمه. التنضيف نفسه بيتأكد من كل الجداول قبل أي مسح، ولو فشل بيسب كل حاجة زي ما هي.
  if (wrote && item.media_asset_id) {
    // عقدة الشجرة بتعمل نسخة من العنصر وبتشاور على نفس الملف، فلو العنصر الأخير
    // اللي بيستخدم الملف اتحذف، العقدة بتتشال معاه قبل ما نحسب الملف مستخدم ولا لأ.
    const left = get<any>(`SELECT COUNT(*) AS c FROM content_items WHERE media_asset_id = ?`, item.media_asset_id)?.c ?? 0;
    if (!left) run(`DELETE FROM content_nodes WHERE media_asset_id = ?`, item.media_asset_id);
    const cleaned = deleteAssetIfUnused(item.media_asset_id);
    // لو الملف مااتشالش، المساحة مارجعتش. لازم المستخدم يعرف بدل ما الشاشة تقول تم الحفظ.
    if (!cleaned.ok && (cleaned.reason === "file" || cleaned.reason === "db")) {
      redirect(`/app/teacher/lectures/${item.lecture_id}?error=${encodeURIComponent("العنصر اتحذف، بس ملفه لسه على التخزين فمساحته مارجعتش. جرّب تحذفه تاني، ولو فضلت المشكلة كلّم الدعم.")}`);
    }
  }
  touchLecture(item.lecture_id);
  revalidatePath(`/app/teacher/lectures/${item.lecture_id}`);
  redirect(`/app/teacher/lectures/${item.lecture_id}?${savedParam(wrote)}`);
}

export async function setUnlockRuleAction(formData: FormData) {
  const user = await teacherUser();
  const scopeType = String(formData.get("scopeType") ?? "item");
  const scopeId = String(formData.get("scopeId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const ruleType = String(formData.get("ruleType") ?? "none");
  let ruleId: string | null = null;
  if (ruleType !== "none") {
    const conditions: any[] = [];
    if (ruleType === "submission") conditions.push({ type: "submission", assessment_id: String(formData.get("assessmentId") ?? "") });
    if (ruleType === "score") conditions.push({ type: "score", assessment_id: String(formData.get("assessmentId") ?? ""), min_percent: Number(formData.get("minPercent") ?? 60) });
    if (ruleType === "date") conditions.push({ type: "date", at: new Date(String(formData.get("date") ?? nowIso())).toISOString() });
    ruleId = id("rul");
    run(`INSERT INTO content_unlock_rules (id, mode, conditions_json) VALUES (?,?,?)`, ruleId, "all", JSON.stringify(conditions));
  }
  if (scopeType === "section") run(`UPDATE lecture_sections SET unlock_rule_id = ? WHERE id = ?`, ruleId, scopeId);
  else run(`UPDATE content_items SET unlock_rule_id = ? WHERE id = ?`, ruleId, scopeId);
  audit(user.actorId, "content.unlock_rule", scopeType, scopeId, { ruleType });
  const lectureId = String(formData.get("lectureId") ?? "");
  touchLecture(lectureId);
  revalidatePath(`/app/teacher/lectures/${lectureId}`);
  redirect(`/app/teacher/lectures/${lectureId}?saved=1`);
}

export async function manualUnlockAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const phone = String(formData.get("phone") ?? "").trim();
  const scopeType = String(formData.get("scopeType") ?? "item");
  const scopeId = String(formData.get("scopeId") ?? "");
  const student = get<any>(`SELECT id FROM users WHERE phone = ?`, phone);
  if (!student) redirect(`/app/teacher/courses/${courseId}?error=${encodeURIComponent("لا يوجد طالب بهذا الرقم")}`);
  run(`INSERT INTO manual_unlocks (id, user_id, scope_type, scope_id, granted_by, note, created_at) VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(user_id, scope_type, scope_id) DO NOTHING`, id("mun"), student!.id, scopeType, scopeId, user.id, "فتح يدوي", nowIso());
  notify(student!.id, "reminder", "تم فتح محتوى لك", "فتح المدرس لك عنصرًا في الكورس يدويًا.", `/app/student/courses/${courseId}`);
  audit(user.actorId, "content.manual_unlock", scopeType, scopeId, { phone });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?saved=1`);
}

/* ---------- التقييمات ---------- */
export async function uploadAssessmentPdfAction(formData: FormData) {
  // بوابة المساحة: رسالة واضحة بالفاضل وإزاي يجدد، مش رفض صامت.
  {
    const u = await teacherUser();
    const f = formData.get("file");
    const size = f instanceof File ? f.size : 0;
    const room = storageRoomError(u.id, size);
    if (room) redirect("/app/teacher/courses?error=" + encodeURIComponent(room));
  }
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  if (!assessment) throw new AppError("التقييم غير موجود", 404);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const up = await trySaveUpload(formData.get("file") as File | null, { ownerId: user.id, policy: "course", courseId: assessment.course_id });
  if (up.error) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(up.error)}`);
  const asset = up.asset;
  if (!asset) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("ارفع ملف PDF")}`);
  if (asset!.kind !== "pdf") redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("الملف لازم يكون PDF")}`);
  const fromPage = Number(formData.get("fromPage") ?? "") || undefined;
  const toPage = Number(formData.get("toPage") ?? "") || undefined;
  if (fromPage && toPage && fromPage > toPage) {
    redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("المدى مقلوب: «من» لازم تكون أصغر من «لحد».")}`);
  }
  const res = ingestPdfAsQuestions(assessment.current_version_id, asset!.id, { from: fromPage, to: toPage });
  audit(user.actorId, "assessment.pdf_ingest", "assessment", assessmentId, { pages: res.created, skipped: res.skipped, from: fromPage ?? 1, to: toPage ?? res.total });
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  if (res.created === 0) {
    redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("الملف ده مش بيتقرأ عندنا، جرّب تصدّره من المتصفح أو الصق النص.")}`);
  }
  if (res.created === 0) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("المدى اللي اخترته مفيهوش صفحات مقروءة. الملف فيه " + res.total + " صفحة.")}`);
  const q = res.skipped.length ? `&skipped=${res.skipped.join(",")}` : "";
  redirect(`/app/teacher/assessments/${assessmentId}?saved=${res.created}${q}`);
}

/** صور متعددة مرة واحدة: كل صورة تبقى سؤال في التقييم بالترتيب. */
export async function uploadAssessmentImagesAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  if (!assessment) throw new AppError("التقييم غير موجود", 404);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("اختار صورة واحدة على الأقل")}`);
  let made = 0;
  for (const f of files.slice(0, 60)) {
    const isPdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name);
    const up = await trySaveUpload(f, { ownerId: user.id, policy: "course", courseId: assessment.course_id });
    if (up.error) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(up.error)}`);
    const asset = up.asset;
    if (!asset) continue;
    if (isPdf) { made += ingestPdfAsQuestions(assessment.current_version_id, asset.id).created; continue; }
    addBlankQuestion(assessment.current_version_id, { assetId: asset.id });
    made += 1;
  }
  audit(user.actorId, "assessment.pages_ingest", "assessment", assessmentId, { pages: made, files: files.length });
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=${made}`);
}

export async function pasteQuestionsAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const text = String(formData.get("text") ?? "");
  const assessment = getAssessment(assessmentId);
  if (!assessment) throw new AppError("التقييم غير موجود", 404);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const count = ingestPastedQuestions(assessment.current_version_id, text);
  if (count === 0) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("مفيش أسئلة واضحة في النص، كل سؤال يبدأ برقم، والاختيارات بحروف أ/ب/ج/د")}`);
  audit(user.actorId, "assessment.paste_split", "assessment", assessmentId, { questions: count });
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=${count}`);
}

/** استبدال صورة سؤال: بيرفع صورة/PDF ويحوّلها لصفحة السؤال بدل القديمة. */
export async function replaceQuestionImageAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const questionId = String(formData.get("questionId") ?? "");
  const assessment = getAssessment(assessmentId);
  if (!assessment) throw new AppError("التقييم غير موجود", 404);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const up = await trySaveUpload(formData.get("file") as File | null, { ownerId: user.id, policy: "course", courseId: assessment.course_id });
  if (up.error) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(up.error)}`);
  const asset = up.asset;
  if (!asset) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent("اختار صورة أو PDF للسؤال")}`);
  run(`DELETE FROM assessment_question_pages WHERE question_id = ?`, questionId);
  run(`INSERT INTO assessment_question_pages (id, question_id, asset_id, page_no, position) VALUES (?,?,?,?,?)`,
    id("qpg"), questionId, asset!.id, null, 0);
  run(`UPDATE assessment_questions SET media_asset_id = ?, source_kind = 'image' WHERE id = ?`, asset!.id, questionId);
  audit(user.actorId, "assessment.question_image", "assessment", assessmentId, { questionId });
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function addQuestionAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  if (!assessment) throw new AppError("التقييم غير موجود", 404);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const file = formData.get("file") as File | null;
  if (file && typeof file !== "string" && file.size > 0) {
    const up = await trySaveUpload(file, { ownerId: user.id, policy: "course", courseId: assessment.course_id });
    if (up.error) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(up.error)}`);
    const asset = up.asset;
    if (asset) addBlankQuestion(assessment.current_version_id, { assetId: asset.id });
  } else {
    addBlankQuestion(assessment.current_version_id, { stem: String(formData.get("stem") ?? "سؤال جديد") });
  }
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function deleteQuestionAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  deleteQuestion(String(formData.get("questionId") ?? ""));
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function mergeQuestionsAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  try {
    mergeQuestions(String(formData.get("keepId") ?? ""), String(formData.get("mergeId") ?? ""));
  } catch (e: any) {
    redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(e.message)}`);
  }
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function splitQuestionAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  try {
    splitQuestion(String(formData.get("questionId") ?? ""));
  } catch (e: any) {
    redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(e.message)}`);
  }
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function moveQuestionAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  moveQuestion(String(formData.get("questionId") ?? ""), Number(formData.get("dir") ?? 1) > 0 ? 1 : -1);
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function saveAnswerKeyAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const questionId = String(formData.get("questionId") ?? "");
  const key = String(formData.get("key") ?? "");
  const points = Number(formData.get("points") ?? 1);
  const explanation = String(formData.get("explanation") ?? "");
  const stem = String(formData.get("stem") ?? "").trim();
  if (key) setCorrectKey(questionId, key, user.id, "تعديل مفتاح الإجابة");
  const wrote = run(`UPDATE assessment_questions SET points = ?, explanation = ?, requires_manual = ?, stem_text = ? WHERE id = ?`,
    points, explanation || null, key === "manual" ? 1 : 0, stem || null, questionId).changes;
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  // «اتحفظ» بتظهر بعدد الصفوف اللي اتغيّرت فعلاً، مش لمجرد إن الفورم اتبعت.
  redirect(`/app/teacher/assessments/${assessmentId}?saved=${wrote > 0 ? 1 : 0}`);
}

/** يوم + ساعة اختيارية → ISO. من غير ساعة، الوقت بيبقى نص الليل والتقويم بيعرض اليوم بس. */
function combineDayTime(day: FormDataEntryValue | null, time: FormDataEntryValue | null): string | null {
  const d = String(day ?? "").trim();
  if (!d) return null;
  const t = String(time ?? "").trim();
  // من غير ساعة: بنخزّن التاريخ نفسه (مش نص ليل UTC اللي بيطلع 2 ص محليًا).
  if (!t || !/^\d{2}:\d{2}$/.test(t)) return d;
  // الساعة اللي المدرس كتبها بتوقيت مصر، مش UTC.
  return cairoToIso(d, t);
}

export async function saveAssessmentSettingsAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  // الفتح لازم يبقى قبل الغلق، التحقق قبل أي كتابة.
  const opensAt = combineDayTime(formData.get("opensAt"), formData.get("opensTime"));
  const closesAt = combineDayTime(formData.get("closesAt"), formData.get("closesTime"));
  if (opensAt && closesAt && new Date(closesAt).getTime() <= new Date(opensAt).getTime()) {
    redirect(`/app/teacher/assessments/${assessmentId}?error=` + encodeURIComponent("آخر موعد للتسليم لازم يكون بعد وقت الفتح."));
  }
  updateSettings(assessment.current_version_id, {
    attempts_allowed: Number(formData.get("attempts") ?? 1),
    time_limit_min: formData.get("timeLimit") ? Number(formData.get("timeLimit")) : null,
    pass_percent: Number(formData.get("passPercent") ?? 60),
    show_score: String(formData.get("showScore") ?? "immediate") as any,
    result_at: formData.get("resultDate") ? new Date(String(formData.get("resultDate"))).toISOString() : null,
    show_answers: !!formData.get("showAnswers"),
    allow_late: !!formData.get("allowLate"),
    notify_parent: !!formData.get("notifyParent"),
    order_mode: String(formData.get("orderMode") ?? "original") as any,
    // مواعيد الفتح والإغلاق: بيظهر منها التقويم للطالب.
    opens_at: opensAt,
    closes_at: closesAt,
  });
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function publishAssessmentAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const res = publishAssessment(assessmentId, user.id);
  if (!res.ok) redirect(`/app/teacher/assessments/${assessmentId}?error=${encodeURIComponent(res.errors.join(" · "))}`);
  const linked = get<any>(`SELECT id FROM content_items WHERE assessment_id = ?`, assessmentId);
  if (linked) run(`UPDATE content_items SET is_visible = 1 WHERE id = ?`, linked.id);
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?published=1`);
}

/** إرجاع التقييم لمسودة: بيختفي من الطلاب الجداد، والمحاولات القديمة بتفضل زي ما هي. */
export async function unpublishAssessmentAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  const wrote = run(`UPDATE assessments SET status = 'draft' WHERE id = ?`, assessmentId).changes;
  audit(user.actorId, "assessment.unpublish", "assessment", assessmentId, {});
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?${savedParam(wrote)}`);
}

export async function newVersionAction(formData: FormData) {
  const user = await teacherUser();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = getAssessment(assessmentId);
  assertCourseManager(user, courseOrThrow(assessment.course_id), "exams");
  startNewVersion(assessmentId, user.id);
  revalidatePath(`/app/teacher/assessments/${assessmentId}`);
  redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
}

export async function manualGradeAction(formData: FormData) {
  const user = await teacherUser();
  const attemptId = String(formData.get("attemptId") ?? "");
  const questionId = String(formData.get("questionId") ?? "");
  const points = Number(formData.get("points") ?? 0);
  const attempt = get<any>(`SELECT at.*, a.course_id FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id WHERE at.id = ?`, attemptId);
  if (!attempt) throw new AppError("المحاولة غير موجودة", 404);
  assertCourseManager(user, courseOrThrow(attempt.course_id), "grading");
  const graded = run(`UPDATE student_answers SET awarded_points = ?, is_correct = ? WHERE attempt_id = ? AND question_id = ?`,
    points, points > 0 ? 1 : 0, attemptId, questionId).changes;
  // مفيش صف إجابة = الدرجة ماتسجلتش. بنوقف بدل ما نسجّل «تصحيح» على الهوا.
  if (graded === 0) {
    redirect(`/app/teacher/assessments/${attempt.assessment_id}/attempts?error=` + encodeURIComponent("مفيش إجابة محفوظة للسؤال ده، الدرجة ماتسجلتش"));
  }
  run(`INSERT INTO grading_records (id, attempt_id, question_id, graded_by, kind, awarded_points, note, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    id("grd"), attemptId, questionId, user.id, "manual", points, "تصحيح يدوي", nowIso());
  const total = get<any>(`SELECT COALESCE(SUM(awarded_points),0) s FROM student_answers WHERE attempt_id = ?`, attemptId)?.s ?? 0;
  const pending = get<any>(`SELECT COUNT(*) c FROM student_answers sa JOIN assessment_questions q ON q.id = sa.question_id
     WHERE sa.attempt_id = ? AND q.requires_manual = 1 AND sa.awarded_points IS NULL`, attemptId)?.c ?? 0;
  run(`UPDATE assessment_attempts SET score = ?, status = ?, graded_at = ? WHERE id = ?`, total, pending > 0 ? "submitted" : "graded", nowIso(), attemptId);
  notify(attempt.student_user_id, "result", "تم تصحيح سؤالك المقالي", `أضاف المدرس درجة لسؤال في محاولتك.`, `/app/student/results/${attemptId}`);
  revalidatePath(`/app/teacher/assessments/${attempt.assessment_id}/attempts`);
  redirect(`/app/teacher/assessments/${attempt.assessment_id}/attempts?saved=1`);
}

/* ---------- الاشتراكات ---------- */
export async function reviewOrderAction(formData: FormData) {
  const user = await teacherUser();
  // نفس الأكشن بيتنادى من صفحة «فلوس مستنية» عند الأدمن.
  const back = String(formData.get("returnTo") ?? "") === "/app/admin/money" ? "/app/admin/money" : "/app/teacher/orders";
  const orderId = String(formData.get("orderId") ?? "");
  const decision = String(formData.get("decision") ?? "confirm");
  const order = get<any>(`SELECT * FROM subscription_orders WHERE id = ?`, orderId);
  if (!order) throw new AppError("الطلب غير موجود", 404);
  let confirmed = 1;
  const course = courseOrThrow(order.course_id);
  assertCourseManager(user, course, "payments");
  if (decision === "confirm") {
    if (user.primary_role !== "admin" && !teacherApproved(course.teacher_user_id)) {
      redirect(`${back}?error=${encodeURIComponent(TEACHER_WAITING_MSG)}`);
    }
    const block = studentLimitBlock(course.teacher_user_id, order.student_user_id);
    if (block) redirect(`${back}?error=${encodeURIComponent(block)}`);
    tx(() => {
      confirmed = run(`UPDATE subscription_orders SET status = 'confirmed', reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`, user.id, nowIso(), nowIso(), orderId).changes;
      const subId = id("sub");
      run(`INSERT INTO subscriptions (id, order_id, course_id, student_user_id, status, starts_at, ends_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
        subId, orderId, order.course_id, order.student_user_id, "active", nowIso(), new Date(Date.now() + 180 * 864e5).toISOString(), nowIso());
      const existing = get<any>(`SELECT id FROM enrollments WHERE course_id = ? AND student_user_id = ?`, order.course_id, order.student_user_id);
      if (existing) run(`UPDATE enrollments SET status = 'active', starts_at = ?, expires_at = ? WHERE id = ?`, nowIso(), new Date(Date.now() + 180 * 864e5).toISOString(), existing.id);
      else run(`INSERT INTO enrollments (id, course_id, student_user_id, status, source, starts_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
        id("enr"), order.course_id, order.student_user_id, "active", "subscription", nowIso(), new Date(Date.now() + 180 * 864e5).toISOString(), nowIso());
    });
    recordSale({ ownerId: course.teacher_user_id, courseId: order.course_id, orderId, studentId: order.student_user_id, amountCents: Number(order.amount_cents ?? 0), source: "direct" });
    notify(order.student_user_id, "order", "تم تفعيل اشتراكك", `طلبك ${order.reference} تم تأكيده. الكورس متاح الآن في مكتبتك.`, `/app/student/courses/${order.course_id}`);
    audit(user.actorId, "order.confirm", "order", orderId, {});
  } else {
    confirmed = run(`UPDATE subscription_orders SET status = 'rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`,
      String(formData.get("reason") ?? "لم يتم التحقق من التحويل"), user.id, nowIso(), nowIso(), orderId);
    notify(order.student_user_id, "order", "تم رفض طلب الاشتراك", String(formData.get("reason") ?? "لم يتم التحقق من التحويل"), `/app/student/orders/${orderId}`);
    audit(user.actorId, "order.reject", "order", orderId, {});
  }
  revalidatePath("/app/teacher/orders");
  revalidatePath(back);
  if (confirmed === 0) redirect(`${back}?error=` + encodeURIComponent("الطلب مش موجود أو اتغيّر، مفيش حاجة اتسجلت"));
  redirect(`${back}?saved=1`);
}

/* ---------- طرق الدفع والفريق والملف ---------- */
export async function addPaymentMethodAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/payments", ["teacher", "academy"]);
  const label = String(formData.get("label") ?? "").trim();
  if (!label) redirect("/app/teacher/payments?error=" + encodeURIComponent("اكتب اسم طريقة الدفع"));
  run(`INSERT INTO teacher_payment_methods (id, teacher_user_id, kind, label, instructions, account_value, link_url, is_active, created_at)
       VALUES (?,?,?,?,?,?,?,1,?)`,
    id("pm"), user.id, String(formData.get("kind") ?? "other"), label,
    String(formData.get("instructions") ?? ""), String(formData.get("account") ?? "") || null,
    String(formData.get("link") ?? "") || null, nowIso());
  revalidatePath("/app/teacher/payments");
  redirect("/app/teacher/payments?saved=1");
}

export async function togglePaymentMethodAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/payments", ["teacher", "academy"]);
  const pmId = String(formData.get("pmId") ?? "");
  const pm = get<any>(`SELECT * FROM teacher_payment_methods WHERE id = ? AND teacher_user_id = ?`, pmId, user.id);
  if (!pm) throw new AppError("طريقة الدفع غير موجودة", 404);
  const wrote = run(`UPDATE teacher_payment_methods SET is_active = ? WHERE id = ?`, pm.is_active ? 0 : 1, pmId).changes;
  revalidatePath("/app/teacher/payments");
  redirect("/app/teacher/payments?${savedParam(wrote)}");
}

/* ---------- حسابات الفريق: المدرس بيعمل الحساب بنفسه ---------- */
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/i;

function teamRedirect(msg?: string, ok?: string) {
  if (msg) redirect("/app/teacher/team?error=" + encodeURIComponent(msg));
  redirect("/app/teacher/team?saved=" + encodeURIComponent(ok ?? "1"));
}

/** إنشاء حساب عضو فريق بيوزر أو جيميل وكلمة سر وتخصصات، مفيش تسجيل ذاتي. */
export async function createTeamAccountAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/team", ["teacher"]);
  const kindRaw = String(formData.get("kind") ?? "username");
  const kind = kindRaw === "email" ? "email" : kindRaw === "phone" ? "phone" : "username";
  const raw = String(formData.get("identifier") ?? "").trim();
  const name = String(formData.get("fullName") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const specialties = normalizeSpecialties(formData.getAll("specialties").map(String));
  if (name.length < 3) teamRedirect("اكتب اسم العضو، 3 حروف على الأقل.");
  const pwErr = passwordError(password);
  if (pwErr) teamRedirect(pwErr);
  if (!specialties.length) teamRedirect("اختار تخصص واحد على الأقل للعضو.");
  let username: string | null = null;
  let email: string | null = null;
  let phone: string | null = null;
  if (kind === "email") {
    const eErr = emailError(raw);
    if (eErr) teamRedirect(eErr);
    email = raw.toLowerCase();
  } else if (kind === "phone") {
    const pErr = phoneError(raw);
    if (pErr) teamRedirect("رقم الموبايل مش صحيح.");
    phone = normalizePhone(raw);
  } else {
    if (!USERNAME_RE.test(raw)) teamRedirect("اسم الدخول حروف إنجليزي وأرقام و . _ - بس، من 3 لـ 32 حرف.");
    username = raw.toLowerCase();
  }
  const dup = get<{ id: string }>(
    `SELECT id FROM users WHERE (username IS NOT NULL AND lower(username) = ?) OR (email IS NOT NULL AND lower(email) = ?) OR (phone IS NOT NULL AND phone = ?) LIMIT 1`,
    username ?? "__none__", email ?? "__none__", phone ?? "__none__"
  );
  if (dup) teamRedirect("الاسم ده مستخدم بالفعل. اختار اسم دخول تاني.");
  const userId = id("usr");
  const labels = specialtyLabels(specialties);
  run(`INSERT INTO users (id, phone, email, username, password_hash, full_name, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`,
    userId, phone, email, username, hashPassword(password), name, nowIso());
  run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?, 'teacher_team', 'teacher', ?, ?)
       ON CONFLICT(user_id, role, scope_type, scope_id) DO NOTHING`, userId, user.id, nowIso());
  run(`INSERT INTO teacher_team_members (id, teacher_user_id, user_id, role_title, permissions_json, status, created_at)
       VALUES (?,?,?,?,?, 'active', ?)
       ON CONFLICT(teacher_user_id, user_id) DO UPDATE SET permissions_json = excluded.permissions_json, status = 'active'`,
    id("tm"), user.id, userId, labels.join(" · ").slice(0, 120), JSON.stringify(specialties), nowIso());
  audit(user.actorId, "team.account_create", "user", userId, { username, email, phone, specialties });
  notify(userId, "welcome", "حسابك على نِلِمّها جاهز", `أضافك ${user.full_name} لفريقه: ${labels.join(" · ")}`, "/app/teacher");
  revalidatePath("/app/teacher/team");
  redirect(`/app/teacher/team?created=${encodeURIComponent(userId)}`);
}

/** تعديل تخصصات عضو موجود، نفس الملف هو مصدر القايمة. */
export async function updateTeamSpecialtiesAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/team", ["teacher"]);
  const memberId = String(formData.get("memberId") ?? "");
  const row = get<any>(`SELECT * FROM teacher_team_members WHERE id = ? AND teacher_user_id = ?`, memberId, user.id);
  if (!row) teamRedirect("العضو مش موجود في فريقك.");
  const specialties = normalizeSpecialties(formData.getAll("specialties").map(String));
  if (!specialties.length) teamRedirect("سيب تخصص واحد على الأقل للعضو.");
  run(`UPDATE teacher_team_members SET permissions_json = ?, role_title = ? WHERE id = ?`,
    JSON.stringify(specialties), specialtyLabels(specialties).join(" · ").slice(0, 120), memberId);
  audit(user.actorId, "team.account_update", "user", row.user_id, { specialties });
  revalidatePath("/app/teacher/team");
  teamRedirect(undefined, "update");
}

/** كلمة سر جديدة لعضو الفريق، المدرس بيكتبها وبيبعتها له. */
export async function resetTeamPasswordAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/team", ["teacher"]);
  const memberId = String(formData.get("memberId") ?? "");
  const password = String(formData.get("password") ?? "");
  const row = get<any>(`SELECT * FROM teacher_team_members WHERE id = ? AND teacher_user_id = ?`, memberId, user.id);
  if (!row) teamRedirect("العضو مش موجود في فريقك.");
  const pwErr = passwordError(password);
  if (pwErr) teamRedirect(pwErr);
  run(`UPDATE users SET password_hash = ? WHERE id = ?`, hashPassword(password), row.user_id);
  run(`DELETE FROM sessions WHERE user_id = ?`, row.user_id);
  audit(user.actorId, "team.password_reset", "user", row.user_id, {});
  revalidatePath("/app/teacher/team");
  teamRedirect(undefined, "password");
}

/** إيقاف أو رجوع عضو للشغل، الحساب بيفضل، الوصول بيتقفل. */
export async function setTeamMemberStatusAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/team", ["teacher"]);
  const memberId = String(formData.get("memberId") ?? "");
  const row = get<any>(`SELECT * FROM teacher_team_members WHERE id = ? AND teacher_user_id = ?`, memberId, user.id);
  if (!row) teamRedirect("العضو مش موجود في فريقك.");
  const next = row.status === "active" ? "stopped" : "active";
  run(`UPDATE teacher_team_members SET status = ? WHERE id = ?`, next, memberId);
  audit(user.actorId, "team.status", "user", row.user_id, { status: next });
  revalidatePath("/app/teacher/team");
  teamRedirect(undefined, next === "active" ? "active" : "stopped");
}

export async function addTeamMemberAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/team", ["teacher"]);
  const phone = String(formData.get("phone") ?? "").trim();
  const roleTitle = String(formData.get("roleTitle") ?? "عضو فريق").trim();
  const perms = formData.getAll("perms").map(String);
  const member = get<any>(`SELECT id FROM users WHERE phone = ?`, phone);
  if (!member) redirect("/app/teacher/team?error=" + encodeURIComponent("لا يوجد مستخدم بهذا الرقم. اطلب منه إنشاء حساب أولًا."));
  run(`INSERT INTO teacher_team_members (id, teacher_user_id, user_id, role_title, permissions_json, status, created_at)
       VALUES (?,?,?,?,?, 'active', ?)
       ON CONFLICT(teacher_user_id, user_id) DO UPDATE SET role_title = excluded.role_title, permissions_json = excluded.permissions_json`,
    id("tm"), user.id, member!.id, roleTitle, JSON.stringify(perms), nowIso());
  run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?, 'teacher_team', 'teacher', ?, ?)
       ON CONFLICT(user_id, role, scope_type, scope_id) DO NOTHING`, member!.id, user.id, nowIso());
  notify(member!.id, "welcome", "أضافك مدرس إلى فريقه", `${user.full_name}، ${roleTitle}`, "/app/teacher");
  revalidatePath("/app/teacher/team");
  redirect("/app/teacher/team?saved=1");
}

export async function saveProfileAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/profile", ["teacher"]);
  const exists = get<any>(`SELECT user_id FROM teacher_profiles WHERE user_id = ?`, user.id);
  if (!exists) throw new AppError("ملف المدرس غير موجود", 404);
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (displayName.length < 3) redirect("/app/teacher/profile?error=" + encodeURIComponent("اكتب الاسم الظاهر، 3 حروف على الأقل."));
  const years = Number(formData.get("years") ?? 0);
  if (!Number.isFinite(years) || years < 0 || years > 60) redirect("/app/teacher/profile?error=" + encodeURIComponent("سنين الخبرة لازم تكون رقم بين 0 و 60."));
  const qualYearRaw = String(formData.get("qualYear") ?? "").trim();
  const qualYear = qualYearRaw === "" ? null : Number(qualYearRaw);
  if (qualYear !== null && (!Number.isFinite(qualYear) || qualYear < 1950 || qualYear > 2040)) {
    redirect("/app/teacher/profile?error=" + encodeURIComponent("سنة التخرج لازم تكون رقم بين 1950 و 2040."));
  }
  // عمودا المؤهل بيتضافوا بالترحيل؛ لو لسه مش موجودين الحفظ مايقفش.
  const hasQual = all<any>(`SELECT name FROM pragma_table_info('teacher_profiles')`).some((c: any) => String(c.name) === "qualification");
  const base = `UPDATE teacher_profiles SET display_name = ?, headline = ?, bio = ?, governorate = ?, years_experience = ?, youtube_channel = ?, sample_video_url = ?, theme_key = ?, accent_color = ?`;
  const params: any[] = [
    String(formData.get("displayName") ?? ""), String(formData.get("headline") ?? ""), String(formData.get("bio") ?? ""),
    String(formData.get("governorate") ?? ""), Number(formData.get("years") ?? 0),
    String(formData.get("youtube") ?? ""), String(formData.get("sample") ?? ""),
    String(formData.get("theme") ?? "clean"), String(formData.get("accent") ?? "#0B6B57"),
  ];
  const wrote = hasQual
    ? run(`${base}, qualification = ?, qualification_year = ? WHERE user_id = ?`,
        ...params, String(formData.get("qualification") ?? "").trim().slice(0, 160), qualYear, user.id).changes
    : run(`${base} WHERE user_id = ?`, ...params, user.id).changes;
  const channels = all<any>(`SELECT * FROM teacher_support_channels WHERE teacher_user_id = ?`, user.id);
  const upsert = (kind: string, label: string, value: string) => {
    if (!value) return;
    const existing = channels.find((c) => c.kind === kind);
    if (existing) run(`UPDATE teacher_support_channels SET value = ?, label = ? WHERE id = ?`, value, label, existing.id);
    else run(`INSERT INTO teacher_support_channels (id, teacher_user_id, kind, label, value, is_public, created_at) VALUES (?,?,?,?,?,1,?)`,
      id("ch"), user.id, kind, label, value, nowIso());
  };
  upsert("whatsapp", "واتساب دعم المدرس", String(formData.get("whatsapp") ?? ""));
  upsert("telegram", "جروب التليجرام", String(formData.get("telegram") ?? ""));
  upsert("hours", "مواعيد الدعم", String(formData.get("hours") ?? ""));
  upsert("rules", "قواعد التواصل", String(formData.get("rules") ?? ""));
  const groupWa = String(formData.get("groupWhatsapp") ?? "").trim().slice(0, 300);
  const groupTg = String(formData.get("groupTelegram") ?? "").trim().slice(0, 300);
  upsert("group_whatsapp", "جروب واتساب", groupWa);
  upsert("group_telegram", "جروب تليجرام", groupTg);
  // مسح الرابط لازم يمسحه فعلًا: لو الخانة اتفضّت، بنشيل صف الجروب بالظبط.
  const clearGroup = (kind: string) => {
    const existing = channels.find((c) => c.kind === kind);
    if (existing) run(`DELETE FROM teacher_support_channels WHERE id = ?`, existing.id);
  };
  if (!groupWa) clearGroup("group_whatsapp");
  if (!groupTg) clearGroup("group_telegram");
  revalidatePath("/app/teacher/profile");
  if (wrote === 0) redirect("/app/teacher/profile?error=" + encodeURIComponent("ملف المدرس مش موجود، البيانات ماتحفظتش"));
  redirect("/app/teacher/profile?saved=1");
}

/* ---------- دعم الكورس ---------- */
export async function saveCourseSupportAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const replyHours = String(formData.get("replyHours") ?? "").trim().slice(0, 160);
  const replyNote = String(formData.get("replyNote") ?? "").trim().slice(0, 400);
  const whatsapp = String(formData.get("whatsapp") ?? "").trim().slice(0, 60);
  const enabled = formData.get("enabled") ? 1 : 0;
  const existing = get<any>(`SELECT course_id FROM course_support_settings WHERE course_id = ?`, courseId);
  let wrote = 1;
  if (existing) {
    wrote = run(`UPDATE course_support_settings SET is_enabled = ?, reply_hours = ?, reply_note = ?, whatsapp = ?, updated_at = ? WHERE course_id = ?`,
      enabled, replyHours, replyNote, whatsapp, nowIso(), courseId).changes;
  } else {
    run(`INSERT INTO course_support_settings (course_id, is_enabled, reply_hours, reply_note, whatsapp, updated_at) VALUES (?,?,?,?,?,?)`,
      courseId, enabled, replyHours, replyNote, whatsapp, nowIso());
  }
  audit(user.actorId, "course.support.update", "course", courseId, { enabled });
  revalidatePath(`/app/teacher/courses/${courseId}`);
  revalidatePath(`/app/student/courses/${courseId}`);
  redirect(`/app/teacher/courses/${courseId}?${savedParam(wrote)}`);
}

/* ===== شجرة محتوى الكورس ===== */
export async function addNodeAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  { const ro = readOnlyBlock(course.teacher_user_id, course.id); if (ro) redirect(`/app/teacher/courses?error=${encodeURIComponent(ro)}`); }
  const parentId = String(formData.get("parentId") ?? "") || null;
  const kind = String(formData.get("kind") ?? "folder") as any;
  const title = String(formData.get("title") ?? "").trim() || "بدون عنوان";
  const description = String(formData.get("description") ?? "").trim();
  const folderQs = parentId ? `&folder=${parentId}` : "";
  let payload: any = {};
  let assetId: string | null = null;
  let assessmentId: string | null = null;

  if (kind === "video" || kind === "file") {
    const url = String(formData.get("url") ?? "").trim();
    if (url) payload = { url };
    const up = await trySaveUpload(formData.get("file") as File | null, { ownerId: user.id, policy: "course", courseId: course.id });
    if (up.error) redirect(`/app/teacher/courses/${courseId}/content?error=${encodeURIComponent(up.error)}${folderQs}`);
    const asset = up.asset;
    if (asset) { assetId = asset.id; payload = { ...payload, pages: asset.page_count, size: asset.byte_size }; }
    if (!url && !asset) redirect(`/app/teacher/courses/${courseId}/content?error=${encodeURIComponent("ارفع ملف أو حط رابط")}${folderQs}`);
  } else if (kind === "text") {
    payload = { body: String(formData.get("body") ?? "") };
  } else if (kind === "assignment" || kind === "exam") {
    const created = createAssessment({
      courseId: course.id, teacherId: course.teacher_user_id, lectureId: null,
      title, kind: kind === "exam" ? "exam" : "homework", templateKey: "classic",
    });
    assessmentId = created.assessmentId;
  }

  const nodeId = createNode({ courseId, parentId, kind, title, description, payload, mediaAssetId: assetId, assessmentId });
  audit(user.actorId, "content.node.add", "course", courseId, { kind, title });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  if (assessmentId) redirect(`/app/teacher/assessments/${assessmentId}?saved=1`);
  redirect(`/app/teacher/courses/${courseId}/content?saved=1${folderQs}`);
}

export async function deleteNodeAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodeId = String(formData.get("nodeId") ?? "");
  // المساحة بترجع للمدرس لما يحذف عنصر بملف: بنجمع ملفات العنصر وكل اللي جواه قبل الحذف.
  const freed = all<any>(
    `WITH RECURSIVE sub(id) AS (
        SELECT id FROM content_nodes WHERE id = ? AND course_id = ?
        UNION ALL
        SELECT c.id FROM content_nodes c JOIN sub ON c.parent_id = sub.id
     )
     SELECT a.id AS asset_id, a.owner_user_id, a.byte_size
       FROM content_nodes n JOIN sub ON n.id = sub.id
       JOIN media_assets a ON a.id = n.media_asset_id`, nodeId, courseId);
  deleteNode(nodeId);
  const byOwner = new Map<string, number>();
  for (const row of freed) {
    const owner = String(row.owner_user_id ?? "");
    if (!owner) continue;
    byOwner.set(owner, (byOwner.get(owner) ?? 0) + Number(row.byte_size ?? 0));
  }
  for (const [owner, bytes] of byOwner) if (bytes > 0) releaseBytes(owner, bytes);
  audit(user.actorId, "content.node.delete", "course", courseId, { nodeId, freedBytes: [...byOwner.values()].reduce((a, b) => a + b, 0) });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  const folderId = String(formData.get("folderId") ?? "") || null;
  redirect(`/app/teacher/courses/${courseId}/content${folderId ? `?folder=${folderId}` : ""}`);
}

export async function moveNodeAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodeId = String(formData.get("nodeId") ?? "");
  const dir = Number(formData.get("dir") ?? 1) > 0 ? 1 : -1;
  moveNode(courseId, nodeId, dir as -1 | 1);
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  const folderId = String(formData.get("folderId") ?? "") || null;
  redirect(`/app/teacher/courses/${courseId}/content${folderId ? `?folder=${folderId}` : ""}`);
}

export async function setNodeLockAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodeId = String(formData.get("nodeId") ?? "");
  const folderId = String(formData.get("folderId") ?? "");
  const lockOn = String(formData.get("lockOn") ?? "");
  const lockRef = String(formData.get("lockRef") ?? "");
  const on = lockOn === "submitted" || lockOn === "completed" ? lockOn : null;
  const wrote = run(`UPDATE content_nodes SET lock_on = ?, lock_ref = ? WHERE id = ? AND course_id = ?`,
    on, on && lockRef ? lockRef : null, nodeId, courseId).changes;
  audit(user.actorId, "content.node.lock", "course", courseId, { nodeId, lockOn: on, lockRef });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  redirect(`/app/teacher/courses/${courseId}/content?${savedParam(wrote)}${folderId ? `&open=${folderId}` : ""}`);
}

/** فصول الدرس: المدرس بيكتبها سطر لكل فصل، وبتتخزن في payload_json بتاع العنصر. */
export async function saveNodeChaptersAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodeId = String(formData.get("nodeId") ?? "");
  const folderId = String(formData.get("folderId") ?? "");
  const node = get<any>(`SELECT id, payload_json FROM content_nodes WHERE id = ? AND course_id = ?`, nodeId, courseId);
  if (!node) redirect(`/app/teacher/courses/${courseId}/content?error=${encodeURIComponent("العنصر مش موجود")}`);
  let payload: any = {};
  try { payload = JSON.parse(node.payload_json ?? "{}"); } catch { payload = {}; }
  const chapters = parseChapters(String(formData.get("chapters") ?? ""));
  payload = { ...payload, chapters };
  run(`UPDATE content_nodes SET payload_json = ? WHERE id = ? AND course_id = ?`, JSON.stringify(payload), nodeId, courseId);
  audit(user.actorId, "content.node.chapters", "course", courseId, { nodeId, count: chapters.length });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  revalidatePath(`/app/student/courses/${courseId}/node/${nodeId}`);
  redirect(`/app/teacher/courses/${courseId}/content?saved=1${folderId ? `&open=${folderId}` : ""}`);
}

/** نشر أو إخفاء عقدة عن الطالب. */
export async function togglePublishAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodeId = String(formData.get("nodeId") ?? "");
  const next = String(formData.get("next") ?? "0") === "1" ? 1 : 0;
  if (next === 1 && user.primary_role !== "admin" && !teacherApproved(course.teacher_user_id)) {
    redirect(`/app/teacher/courses/${courseId}/content?error=${encodeURIComponent(TEACHER_WAITING_MSG)}`);
  }
  run(`UPDATE content_nodes SET is_published = ? WHERE id = ? AND course_id = ?`, next, nodeId, courseId);
  audit(user.actorId, "content.node.publish", "course", courseId, { nodeId, published: next });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  revalidatePath(`/app/student/courses/${courseId}/content`);
}

/** ترتيب بالسحب: العقدة تتحط قبل عقدة تانية بنفس المجلد. */
export async function moveNodeToAction(courseId: string, nodeId: string, beforeNodeId: string | null) {
  const user = await teacherUser();
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodes = courseNodes(courseId);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node || nodeId === beforeNodeId) return;
  const sibs = nodes
    .filter((n) => (n.parent_id ?? null) === (node.parent_id ?? null))
    .sort((a, b) => a.position - b.position);
  const rest = sibs.filter((s) => s.id !== nodeId);
  const at = beforeNodeId ? rest.findIndex((s) => s.id === beforeNodeId) : rest.length;
  rest.splice(at < 0 ? rest.length : at, 0, node);
  rest.forEach((s, i) => run(`UPDATE content_nodes SET position = ? WHERE id = ?`, i + 1, s.id));
  audit(user.actorId, "content.node.reorder", "course", courseId, { nodeId, beforeNodeId });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
}

/** مفتاح «الواجب يقفل اللي بعده» على العقدة نفسها. */
export async function toggleGateAction(formData: FormData) {
  const user = await teacherUser();
  const courseId = String(formData.get("courseId") ?? "");
  const course = courseOrThrow(courseId);
  assertCourseManager(user, course, "content");
  const nodeId = String(formData.get("nodeId") ?? "");
  const next = String(formData.get("next") ?? "0") === "1" ? 1 : 0;
  run(`UPDATE content_nodes SET gate_after = ? WHERE id = ? AND course_id = ?`, next, nodeId, courseId);
  audit(user.actorId, "content.node.gate", "course", courseId, { nodeId, gate: next });
  revalidatePath(`/app/teacher/courses/${courseId}/content`);
  revalidatePath(`/app/student/courses/${courseId}/content`);
}
