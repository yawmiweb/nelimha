import { all, get } from "./db";
import { hiddenFromBoard } from "@/lib/points-settings";

export function enrolledCourses(userId: string) {
  return all<any>(
    `SELECT c.*, e.starts_at, e.expires_at, tp.display_name AS teacher_display, sub.name_ar AS subject_name,
            g.name_ar AS grade_name, s.name_ar AS system_name
     FROM enrollments e JOIN courses c ON c.id = e.course_id
     LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
     LEFT JOIN subjects sub ON sub.id = c.subject_id
     LEFT JOIN grade_levels g ON g.id = c.grade_level_id
     LEFT JOIN education_systems s ON s.id = c.education_system_id
     WHERE e.student_user_id = ? AND e.status = 'active'
       AND (e.expires_at IS NULL OR e.expires_at > ?)
     ORDER BY e.created_at DESC`, userId, new Date().toISOString()
  );
}

export function courseProgress(userId: string, courseId: string) {
  const items = all<any>(
    `SELECT i.id FROM content_items i JOIN lecture_sections s ON s.id = i.section_id
     JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id
     WHERE u.course_id = ? AND l.is_published = 1 AND s.is_visible = 1 AND i.is_visible = 1 AND i.type <> 'announcement'`, courseId
  );
  const done = all<any>(
    `SELECT cc.content_item_id FROM content_completions cc
     JOIN content_items i ON i.id = cc.content_item_id JOIN lecture_sections s ON s.id = i.section_id
     JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id
     WHERE u.course_id = ? AND cc.user_id = ?`, courseId, userId
  );
  const total = items.length;
  const completed = done.length;
  return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };
}

export function nextUp(userId: string) {
  const courses = enrolledCourses(userId);
  for (const course of courses) {
    const row = get<any>(
      `SELECT i.id AS item_id, i.title AS item_title, i.type, l.id AS lecture_id, l.title AS lecture_title, c.id AS course_id
       FROM content_items i JOIN lecture_sections s ON s.id = i.section_id
       JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id JOIN courses c ON c.id = u.course_id
       LEFT JOIN content_completions cc ON cc.content_item_id = i.id AND cc.user_id = ?
       WHERE c.id = ? AND l.is_published = 1 AND s.is_visible = 1 AND i.is_visible = 1 AND cc.id IS NULL AND i.type <> 'announcement'
       ORDER BY u.position, l.position, s.position, i.position LIMIT 1`, userId, course.id
    );
    if (row) return { ...row, course_title: course.title };
  }
  return null;
}

export function pendingTasks(userId: string) {
  return all<any>(
    `SELECT a.id, a.title, a.kind, a.status, c.id AS course_id, c.title AS course_title,
            (SELECT COUNT(*) FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?) AS attempts
     FROM assessments a JOIN courses c ON c.id = a.course_id
     JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
     WHERE a.status = 'published'
     ORDER BY a.published_at DESC`, userId, userId
  ).filter((r) => r.attempts === 0);
}

export function recentResults(userId: string, limit = 5) {
  return all<any>(
    `SELECT at.*, a.title, a.kind, c.title AS course_title
     FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id JOIN courses c ON c.id = a.course_id
     WHERE at.student_user_id = ? AND at.status <> 'in_progress'
     ORDER BY at.submitted_at DESC LIMIT ?`, userId, limit
  );
}

export function studentStats(userId: string) {
  const rows = all<any>(`SELECT at.score, at.max_score FROM assessment_attempts at WHERE at.student_user_id = ? AND at.status <> 'in_progress'`, userId);
  const avg = rows.length ? rows.reduce((n, r) => n + (r.max_score ? (r.score / r.max_score) * 100 : 0), 0) / rows.length : 0;
  const points = get<any>(`SELECT COALESCE(SUM(points),0) p FROM points_ledger WHERE user_id = ?`, userId)?.p ?? 0;
  const courses = enrolledCourses(userId).length;
  const done = get<any>(`SELECT COUNT(*) c FROM assessment_attempts WHERE student_user_id = ? AND status <> 'in_progress'`, userId)?.c ?? 0;
  return { avg, points, courses, done };
}

export function courseLeaderboardRows(courseId: string, limit = 10, since?: string | null) {
  const rows = all<any>(
    `SELECT u.id, u.full_name, COALESCE(SUM(p.points),0) AS total
     FROM points_ledger p JOIN users u ON u.id = p.user_id
     WHERE p.course_id = ? AND (? IS NULL OR p.created_at >= ?)
     GROUP BY u.id ORDER BY total DESC LIMIT ?`, courseId, since ?? null, since ?? null, limit
  );
  // اللي قافل ظهور نقاطه من إعدادات الخصوصية بيتشال من اللوحة
  const hidden = hiddenFromBoard();
  return rows.filter((r) => !hidden.has(r.id));
}

/** «تقدّمي يتشارك مع ولي أمري» — الافتراضي مشارَك */
export function sharesProgress(studentId: string): boolean {
  const v = get<any>(`SELECT value FROM user_privacy WHERE user_id = ? AND key = 'show_progress'`, studentId)?.value;
  return (v ?? "1") === "1";
}

export function maskName(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
}
