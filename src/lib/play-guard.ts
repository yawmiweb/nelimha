import { all, id, nowIso, run } from "./db";

/**
 * حد التشغيل: الدرس الواحد بيتشغّل على جهازين في نفس الوقت كتير.
 * بنسجّل آخر ظهور لكل جهاز، ولو جهاز تالت طلب رابط وهو مش من ضمن
 * الجهازين النشطين، بنرفض بهدوء ونقول للطالب الحقيقة: اقفل واحد.
 * مفيش قفل للحساب ولا عقوبة، ده تنظيم تشغيل بس.
 */
export const MAX_CONCURRENT_PLAYS = 2;
const WINDOW_MS = 15 * 60 * 1000;
let tableReady = false;

function ensureTable() {
  if (tableReady) return;
  run(`CREATE TABLE IF NOT EXISTS play_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        node_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        last_seen_at TEXT NOT NULL)`);
  run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_play_sessions ON play_sessions(user_id, node_id, device_id)`);
  tableReady = true;
}

export function registerPlay(userId: string, nodeId: string, deviceId: string): { ok: boolean; error?: string } {
  try {
    ensureTable();
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    run(`DELETE FROM play_sessions WHERE last_seen_at < ?`, since);
    const rows = all<any>(`SELECT device_id FROM play_sessions WHERE user_id = ? AND node_id = ?`, userId, nodeId);
    const known = rows.some((r) => String(r.device_id) === deviceId);
    if (!known && rows.length >= MAX_CONCURRENT_PLAYS) {
      return {
        ok: false,
        error: "الدرس ده شغال على جهازين تانيين دلوقتي. اقفل واحد منهم وحدّث الصفحة، وهيكمّل معاك هنا.",
      };
    }
    run(`INSERT INTO play_sessions (id, user_id, node_id, device_id, last_seen_at) VALUES (?,?,?,?,?)
         ON CONFLICT(user_id, node_id, device_id) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
      id("pls"), userId, nodeId, deviceId, nowIso());
    return { ok: true };
  } catch {
    // لو الجدول مش جاهز لأي سبب، منمنعش الطالب من درسه.
    return { ok: true };
  }
}
