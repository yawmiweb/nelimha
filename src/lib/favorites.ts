/** كورسات الطالب المفضّلة — صف لكل (طالب، كورس). */
import { all, get, run, nowIso } from "./db";

export function isFavorite(userId: string, courseId: string): boolean {
  try {
    return !!get<any>(`SELECT 1 AS ok FROM student_favorites WHERE user_id = ? AND course_id = ?`, userId, courseId);
  } catch { return false; }
}

export function favoriteCourseIds(userId: string): string[] {
  try {
    return all<any>(`SELECT course_id FROM student_favorites WHERE user_id = ?`, userId).map((r) => String(r.course_id));
  } catch { return []; }
}

export function toggleFavorite(userId: string, courseId: string): { added: boolean } {
  const existing = get<any>(`SELECT 1 AS ok FROM student_favorites WHERE user_id = ? AND course_id = ?`, userId, courseId);
  if (existing) {
    run(`DELETE FROM student_favorites WHERE user_id = ? AND course_id = ?`, userId, courseId);
    return { added: false };
  }
  run(`INSERT INTO student_favorites (user_id, course_id, created_at) VALUES (?,?,?)`, userId, courseId, nowIso());
  return { added: true };
}
