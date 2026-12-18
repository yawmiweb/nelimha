/**
 * أولوية الظهور في البحث: المدرس بيطلب اسم مستخدم إنجليزي وكلمات بحث عربي،
 * والأدمن هو اللي يعتمدها. الميزة داخل المنصة بس (ظهور في البحث، مش شراء اسم خارجي).
 */
import { all, get, nowIso, run } from "./db";

export type KeywordRow = {
  teacher_user_id: string; full_name: string; phone: string;
  keywords: string; username: string | null; status: string;
  requested_at: string | null; decided_at: string | null; note: string | null;
};

export function listKeywordRows(): KeywordRow[] {
  try {
    return all<KeywordRow>(
      `SELECT u.id AS teacher_user_id, u.full_name, u.phone,
              COALESCE(k.keywords, '') AS keywords, k.username, COALESCE(k.status, 'none') AS status,
              k.requested_at, k.decided_at, k.note
         FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher'
         LEFT JOIN teacher_search_keywords k ON k.teacher_user_id = u.id
        ORDER BY (k.status = 'active') DESC, u.full_name`
    );
  } catch { return []; }
}

export function teacherKeywords(teacherId: string) {
  try {
    return get<any>(`SELECT * FROM teacher_search_keywords WHERE teacher_user_id = ?`, teacherId) ?? null;
  } catch { return null; }
}

export function requestKeywords(teacherId: string, username: string, keywords: string) {
  const existing = teacherKeywords(teacherId);
  const clean = keywords.split(/[,،]/).map((k) => k.trim()).filter(Boolean).slice(0, 20).join(", ");
  if (!username.trim() || !clean) return { ok: false as const, error: "اكتب اسم المستخدم وكلمة بحث واحدة على الأقل" };
  if (existing) {
    run(`UPDATE teacher_search_keywords SET username = ?, keywords = ?, status = 'pending', requested_at = ?, note = NULL WHERE teacher_user_id = ?`,
      username.trim(), clean, nowIso(), teacherId);
  } else {
    run(`INSERT INTO teacher_search_keywords (teacher_user_id, keywords, username, status, requested_at) VALUES (?,?,?,'pending',?)`,
      teacherId, clean, username.trim(), nowIso());
  }
  return { ok: true as const };
}

export function decideKeywords(teacherId: string, status: "active" | "rejected", adminId: string, keywords?: string, note?: string) {
  const existing = teacherKeywords(teacherId);
  if (!existing) return { ok: false as const, error: "مفيش طلب" };
  run(`UPDATE teacher_search_keywords SET status = ?, keywords = COALESCE(?, keywords), decided_at = ?, decided_by = ?, note = ? WHERE teacher_user_id = ?`,
    status, keywords?.trim() || null, nowIso(), adminId, note || null, teacherId);
  return { ok: true as const };
}
