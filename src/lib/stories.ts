import { all, get, nowIso, run } from "./db";

/**
 * ستوري المدرس من ناحية الطالب: الستوري النشط (24 ساعة) لمدرسين الطالب مشترك
 * في كورساتهم، ومعاه إذا كان الطالب شافه ولا لأ. المشاهدة بتتسجل مرة واحدة لكل
 * ستوري، والستوري اللي وقته خلص مايظهرش أصلًا.
 */

export interface StudentStory {
  id: string; body: string; asset_id: string | null; created_at: string; expires_at: string;
  teacher_id: string; teacher_name: string; viewed: boolean;
}

export function activeStoriesForStudent(studentId: string, limit = 12): StudentStory[] {
  try {
    const rows = all<StudentStory>(
      `SELECT s.id, s.body, s.asset_id, s.created_at, s.expires_at,
              s.teacher_user_id AS teacher_id,
              COALESCE(tp.display_name, u.full_name) AS teacher_name,
              CASE WHEN v.user_id IS NULL THEN 0 ELSE 1 END AS viewed
         FROM teacher_stories s
         JOIN users u ON u.id = s.teacher_user_id
         LEFT JOIN teacher_profiles tp ON tp.user_id = s.teacher_user_id
         LEFT JOIN teacher_story_views v ON v.story_id = s.id AND v.user_id = ?
        WHERE s.expires_at > ?
          AND s.teacher_user_id IN (
            SELECT c.teacher_user_id FROM enrollments e JOIN courses c ON c.id = e.course_id
             WHERE e.student_user_id = ? AND e.status = 'active')
        ORDER BY viewed ASC, s.created_at DESC
        LIMIT ?`,
      studentId, nowIso(), studentId, 40
    );
    // دايرة واحدة لكل مدرس زي الستوري المعروف: أحدث ستوري لسه ماشافهوش،
    // ولو شافهم كلهم بنعرض أحدث واحد عنده.
    const byTeacher = new Map<string, StudentStory>();
    for (const row of rows) {
      const prev = byTeacher.get(row.teacher_id);
      if (!prev) { byTeacher.set(row.teacher_id, row); continue; }
      if (prev.viewed && !row.viewed) byTeacher.set(row.teacher_id, row);
    }
    return [...byTeacher.values()].slice(0, limit);
  } catch {
    return [];
  }
}

/** الستوري ده للطالب؟ بيرجّع الصف لو مسموح، وnull لو مش لمدرسه أو وقته خلص. */
export function storyForStudent(studentId: string, storyId: string): StudentStory | null {
  const row = get<StudentStory>(
    `SELECT s.id, s.body, s.asset_id, s.created_at, s.expires_at,
            s.teacher_user_id AS teacher_id,
            COALESCE(tp.display_name, u.full_name) AS teacher_name,
            CASE WHEN v.user_id IS NULL THEN 0 ELSE 1 END AS viewed
       FROM teacher_stories s
       JOIN users u ON u.id = s.teacher_user_id
       LEFT JOIN teacher_profiles tp ON tp.user_id = s.teacher_user_id
       LEFT JOIN teacher_story_views v ON v.story_id = s.id AND v.user_id = ?
      WHERE s.id = ? AND s.expires_at > ?
        AND s.teacher_user_id IN (
          SELECT c.teacher_user_id FROM enrollments e JOIN courses c ON c.id = e.course_id
           WHERE e.student_user_id = ? AND e.status = 'active')`,
    studentId, storyId, nowIso(), studentId
  );
  return row ?? null;
}

/** مشاهدة واحدة لكل طالب لكل ستوري — التكرار مايزوّدش العدد. */
export function recordStoryView(storyId: string, userId: string) {
  run(`INSERT OR IGNORE INTO teacher_story_views (story_id, user_id, viewed_at) VALUES (?,?,?)`, storyId, userId, nowIso());
}
