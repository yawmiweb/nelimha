/**
 * إضافات بروفايل المدرس: المؤهل، التقييمات، المتابعة، الجروبات.
 * القراءة بس هنا — أي كتابة بتحصل من أكشن المدرس/الطالب، والجداول بتتعمل بإجراء oneoff.
 */
import { all, get } from "@/lib/db";

/**
 * الجداول دي بتتعمل بإجراء oneoff بيشغّله المالك. لحد ما يتشغّل، أي قراءة بترجع
 * قيمة فاضية بدل ما تكسر الصفحة — عشان الصفحات تشتغل قبل وبعد الإجراء.
 */
function safe<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch { return fallback; }
}

export interface RatingSummary { avg: number; count: number }

/** متوسط تقييمات المدرس (أو كورس معيّن لو اتبعت courseId). */
export function ratingSummary(teacherUserId: string, courseId?: string): RatingSummary {
  return safe(() => ratingSummaryUnsafe(teacherUserId, courseId), { avg: 0, count: 0 });
}

function ratingSummaryUnsafe(teacherUserId: string, courseId?: string): RatingSummary {
  const row = courseId
    ? get<any>(`SELECT AVG(stars) AS avg, COUNT(*) AS c FROM teacher_ratings WHERE teacher_user_id = ? AND course_id = ?`, teacherUserId, courseId)
    : get<any>(`SELECT AVG(stars) AS avg, COUNT(*) AS c FROM teacher_ratings WHERE teacher_user_id = ?`, teacherUserId);
  return { avg: row?.avg ? Number(row.avg) : 0, count: Number(row?.c ?? 0) };
}

export function followersCount(teacherUserId: string): number {
  return safe(() => Number(get<any>(`SELECT COUNT(*) AS c FROM teacher_follows WHERE teacher_user_id = ?`, teacherUserId)?.c ?? 0), 0);
}

export function isFollowing(userId: string, teacherUserId: string): boolean {
  return safe(() => !!get<any>(`SELECT 1 AS x FROM teacher_follows WHERE user_id = ? AND teacher_user_id = ?`, userId, teacherUserId), false);
}

/** هل الطالب خلّص عنصر واحد على الأقل من الكورس؟ التقييم بيتفتح بعد كده بس. */
export function canRateCourse(userId: string, courseId: string): boolean {
  return safe(() => canRateCourseUnsafe(userId, courseId), false);
}

function canRateCourseUnsafe(userId: string, courseId: string): boolean {
  const done = get<any>(
    `SELECT COUNT(*) AS c FROM content_completions cc
     JOIN content_items i ON i.id = cc.content_item_id
     JOIN lecture_sections s ON s.id = i.section_id
     JOIN lectures l ON l.id = s.lecture_id
     JOIN course_units u ON u.id = l.unit_id
     WHERE u.course_id = ? AND cc.user_id = ? AND cc.completed_at IS NOT NULL`,
    courseId, userId
  );
  return Number(done?.c ?? 0) > 0;
}

export function myRating(userId: string, courseId: string) {
  return safe(() => get<any>(`SELECT * FROM teacher_ratings WHERE student_user_id = ? AND course_id = ?`, userId, courseId), undefined);
}

/** أول اسم بس — مفيش أي بيانات تانية عن الطالب في التقييم. */
export function firstNameOnly(fullName: string): string {
  const clean = String(fullName ?? "").trim();
  if (!clean) return "طالب";
  const first = clean.split(/\s+/)[0];
  return first.length > 1 ? first : "طالب";
}

export function courseRatings(teacherUserId: string, limit = 6) {
  return safe(() => all<any>(
    `SELECT r.*, u.full_name FROM teacher_ratings r JOIN users u ON u.id = r.student_user_id
     WHERE r.teacher_user_id = ? ORDER BY r.created_at DESC LIMIT ?`, teacherUserId, limit
  ), []);
}

export function teacherGroups(teacherUserId: string) {
  return safe(() => all<any>(
    `SELECT * FROM teacher_support_channels WHERE teacher_user_id = ? AND kind IN ('group_whatsapp','group_telegram') AND value <> ''`,
    teacherUserId
  ), []);
}
