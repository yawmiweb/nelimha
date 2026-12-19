import { all, get, id, nowIso, run } from "./db";

/**
 * منتدى الكورس: أسئلة وأجوبة جوه كل كورس. الطالب بيسأل في كورساته، والمدرس
 * (أو عضو فريقه) بيرد. مفيش أرقام هواتف ولا رسايل خاصة بين الطلاب — كل حاجة
 * مكتوبة على الموضوع نفسه.
 */
export interface ForumTopic {
  id: string; course_id: string; author_user_id: string; title: string; body: string;
  is_pinned: number; is_locked: number; deleted_at: string | null; created_at: string;
  course_title?: string | null; author_name?: string | null; replies?: number; last_at?: string | null;
}

export function topicsForCourses(courseIds: string[]): ForumTopic[] {
  if (!courseIds.length) return [];
  try {
    return all<ForumTopic>(
      `SELECT t.*, c.title AS course_title, u.full_name AS author_name,
              (SELECT COUNT(*) FROM forum_replies r WHERE r.topic_id = t.id AND r.deleted_at IS NULL) AS replies,
              (SELECT MAX(r.created_at) FROM forum_replies r WHERE r.topic_id = t.id AND r.deleted_at IS NULL) AS last_at
         FROM forum_topics t
         LEFT JOIN courses c ON c.id = t.course_id
         LEFT JOIN users u ON u.id = t.author_user_id
        WHERE t.deleted_at IS NULL AND t.course_id IN (${courseIds.map(() => "?").join(",")})
        ORDER BY t.is_pinned DESC, COALESCE(last_at, t.created_at) DESC LIMIT 100`, ...courseIds
    );
  } catch { return []; }
}

export function topicById(topicId: string) {
  try {
    return get<ForumTopic>(
      `SELECT t.*, c.title AS course_title, u.full_name AS author_name
         FROM forum_topics t LEFT JOIN courses c ON c.id = t.course_id LEFT JOIN users u ON u.id = t.author_user_id
        WHERE t.id = ? AND t.deleted_at IS NULL`, topicId
    );
  } catch { return undefined; }
}

export function repliesOf(topicId: string) {
  try {
    return all<any>(
      `SELECT r.*, u.full_name AS author_name, u.id AS author_id,
              EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id = r.author_user_id AND ur.role IN ('teacher','teacher_team')) AS by_teacher
         FROM forum_replies r LEFT JOIN users u ON u.id = r.author_user_id
        WHERE r.topic_id = ? AND r.deleted_at IS NULL ORDER BY r.created_at ASC LIMIT 200`, topicId
    );
  } catch { return []; }
}

/** كورسات الطالب المشترك فيها — دي اللي بيشوف منتدياتها. */
export function studentCourseIds(studentUserId: string): string[] {
  try {
    return all<any>(
      `SELECT c.id FROM courses c JOIN enrollments e ON e.course_id = c.id
        WHERE e.student_user_id = ? AND e.status = 'active'`, studentUserId
    ).map((r) => String(r.id));
  } catch { return []; }
}

export function teacherCourseIds(teacherUserId: string): string[] {
  try {
    return all<any>(`SELECT id FROM courses WHERE teacher_user_id = ?`, teacherUserId).map((r) => String(r.id));
  } catch { return []; }
}

export function createTopic(courseId: string, authorUserId: string, title: string, body: string) {
  const tid = id("ftp");
  run(`INSERT INTO forum_topics (id, course_id, author_user_id, title, body, is_pinned, is_locked, created_at) VALUES (?, ?, ?, ?, ?, 0, 0, ?)`,
    tid, courseId, authorUserId, title, body, nowIso());
  return tid;
}

export function createReply(topicId: string, authorUserId: string, body: string) {
  const rid = id("frp");
  run(`INSERT INTO forum_replies (id, topic_id, author_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)`,
    rid, topicId, authorUserId, body, nowIso());
  return rid;
}

export function softDeleteTopic(topicId: string) {
  run(`UPDATE forum_topics SET deleted_at = ? WHERE id = ?`, nowIso(), topicId);
}

export function softDeleteReply(replyId: string) {
  run(`UPDATE forum_replies SET deleted_at = ? WHERE id = ?`, nowIso(), replyId);
}

export function setTopicFlag(topicId: string, flag: "is_pinned" | "is_locked", value: boolean) {
  run(`UPDATE forum_topics SET ${flag} = ? WHERE id = ?`, value ? 1 : 0, topicId);
}

export function replyById(replyId: string) {
  return get<any>(`SELECT * FROM forum_replies WHERE id = ? AND deleted_at IS NULL`, replyId);
}
