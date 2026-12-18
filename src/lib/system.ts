import { get, id, nowIso, run } from "./db";
import { getPointsSettings } from "./points-settings";

export function notify(userId: string, type: string, title: string, body = "", link?: string) {
  if (!userId) return;
  const pref = get<any>(
    `SELECT enabled FROM notification_preferences WHERE user_id = ? AND type = ? AND channel = 'in_app'`, userId, type
  );
  if (pref && pref.enabled === 0) return;
  run(`INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("ntf"), userId, type, title, body, link ?? null, nowIso());
}

export function audit(actorUserId: string | null, action: string, entityType: string, entityId: string, meta: Record<string, unknown> = {}, ip?: string | null) {
  // النوع بيتكتب في عمود action، وبيتحفظ كمان جوه meta_json عشان ما يضيعش
  // لو العمود ماوصلش القيمة لأي سبب — السجل مايقولش «عمل إيه» أبدًا.
  run(`INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, meta_json, ip, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    id("aud"), actorUserId, action, entityType, entityId, JSON.stringify({ ...meta, _action: action }), ip ?? null, nowIso());
}

/** يسجل النقاط مع منع التكرار عبر (source_type, source_id, user_id) */
export function awardPoints(userId: string, courseId: string | null, points: number, reasonKey: string, sourceType: string, sourceId: string, note = "") {
  try {
    // معامل النقاط من إعدادات لوحة الشرف — بيطبّق وقت المنح، والحركة بتتسجل بالقيمة النهائية
    const rate = getPointsSettings().rate;
    const awarded = Math.max(1, Math.round(points * rate));
    run(`INSERT INTO points_ledger (id, user_id, course_id, points, reason_key, source_type, source_id, note, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      id("pts"), userId, courseId, awarded, reasonKey, sourceType, sourceId, note, nowIso());
    return true;
  } catch {
    return false; // نقطة مكررة أو خطأ قيد
  }
}

export function userPoints(userId: string, courseId?: string): number {
  const row = courseId
    ? get<any>(`SELECT COALESCE(SUM(points),0) AS p FROM points_ledger WHERE user_id = ? AND course_id = ?`, userId, courseId)
    : get<any>(`SELECT COALESCE(SUM(points),0) AS p FROM points_ledger WHERE user_id = ?`, userId);
  return row?.p ?? 0;
}

export function courseLeaderboard(courseId: string, limit = 10) {
  return get<any>(`SELECT is_visible, display_mode FROM leaderboard_settings WHERE course_id = ?`, courseId) ?? { is_visible: 1, display_mode: "masked" };
}
