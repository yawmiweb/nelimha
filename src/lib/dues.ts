/**
 * متأخرات المدرسين: كل مستحق unpaid وله تاريخ استحقاق.
 * بعد 30 يوم → تحذير. بعد 3 أيام من التحذير → حظر **مقترح** لازم الأدمن يأكده،
 * والأدمن هو اللي يحدد مدة الحظر ويفكّه.
 */
import { all, get, id, nowIso, run } from "./db";
import { ar, countN } from "./format";

export const WARN_AFTER_DAYS = 30;
export const BLOCK_AFTER_WARN_DAYS = 3;

export type DuesRow = {
  teacher_user_id: string; full_name: string; phone: string;
  due_cents: number; oldest_due_at: string | null; days_late: number;
  last_warned_at: string | null; blocked_until: string | null; block_suggested: boolean;
  warn_allowed: boolean; block_allowed: boolean;
};

export function duesOverview(nowMs = Date.now()): DuesRow[] {
  try {
    const rows = all<any>(
      `SELECT c.teacher_user_id, u.full_name, u.phone,
              COALESCE(SUM(c.amount_cents), 0) AS due_cents,
              MIN(c.due_at) AS oldest_due_at,
              MAX(c.warned_at) AS last_warned_at,
              MAX(c.block_until) AS blocked_until
         FROM teacher_charges c JOIN users u ON u.id = c.teacher_user_id
        WHERE c.status = 'unpaid'
        GROUP BY c.teacher_user_id
        ORDER BY due_cents DESC`
    );
    return rows.map((r) => {
      const daysLate = r.oldest_due_at ? Math.max(0, Math.floor((nowMs - new Date(r.oldest_due_at).getTime()) / 864e5)) : 0;
      const warnDays = r.last_warned_at ? Math.floor((nowMs - new Date(r.last_warned_at).getTime()) / 864e5) : null;
      return {
        ...r,
        days_late: Math.max(0, daysLate),
        block_suggested: daysLate >= WARN_AFTER_DAYS && warnDays !== null && warnDays >= BLOCK_AFTER_WARN_DAYS && !r.blocked_until,
        warn_allowed: daysLate >= WARN_AFTER_DAYS && !r.last_warned_at,
        block_allowed: daysLate >= WARN_AFTER_DAYS && r.last_warned_at !== null && (warnDays ?? 0) >= BLOCK_AFTER_WARN_DAYS,
      };
    });
  } catch { return []; }
}

/** التحذير ممنوع قبل اليوم 30 بالظبط — الحساب على تاريخ الاستحقاق. */
export function canWarn(teacherId: string, nowMs = Date.now()): { ok: boolean; reason?: string } {
  const row = get<any>(
    `SELECT MIN(due_at) AS oldest FROM teacher_charges WHERE teacher_user_id = ? AND status = 'unpaid'`, teacherId);
  if (!row?.oldest) return { ok: false, reason: "مفيش مستحقات" };
  const days = Math.floor((nowMs - new Date(row.oldest).getTime()) / 864e5);
  if (days < WARN_AFTER_DAYS) return { ok: false, reason: `ناقص ${countN(WARN_AFTER_DAYS - days, "day")} على اليوم ${ar(WARN_AFTER_DAYS)}` };
  return { ok: true };
}

export function warnTeacher(teacherId: string) {
  const check = canWarn(teacherId);
  if (!check.ok) return check;
  run(`UPDATE teacher_charges SET warned_at = ? WHERE teacher_user_id = ? AND status = 'unpaid'`, nowIso(), teacherId);
  return { ok: true as const };
}

/** الحظر العادي: لازم 30 يوم + تحذير مبعوت + 3 أيام بعده. */
export function canBlock(teacherId: string, nowMs = Date.now()): { ok: boolean; reason?: string } {
  const row = get<any>(
    `SELECT MIN(due_at) AS oldest, MAX(warned_at) AS warned FROM teacher_charges WHERE teacher_user_id = ? AND status = 'unpaid'`,
    teacherId);
  if (!row?.oldest) return { ok: false, reason: "مفيش مستحقات" };
  const days = Math.floor((nowMs - new Date(row.oldest).getTime()) / 864e5);
  if (days < WARN_AFTER_DAYS) return { ok: false, reason: `الحظر بعد ${countN(WARN_AFTER_DAYS, "day")} — ناقص ${countN(WARN_AFTER_DAYS - days, "day")}` };
  if (!row.warned) return { ok: false, reason: "التحذير لسه ما اتبعتش" };
  const sinceWarn = Math.floor((nowMs - new Date(row.warned).getTime()) / 864e5);
  if (sinceWarn < BLOCK_AFTER_WARN_DAYS) return { ok: false, reason: `ناقص ${countN(BLOCK_AFTER_WARN_DAYS - sinceWarn, "day")} بعد التحذير` };
  return { ok: true };
}

export function blockTeacher(teacherId: string, days: number | null) {
  const until = days ? new Date(Date.now() + days * 864e5).toISOString() : null;
  run(`UPDATE teacher_charges SET blocked_at = ?, block_until = ? WHERE teacher_user_id = ? AND status = 'unpaid'`,
    nowIso(), until, teacherId);
}

export function unblockTeacher(teacherId: string) {
  run(`UPDATE teacher_charges SET blocked_at = NULL, block_until = NULL WHERE teacher_user_id = ?`, teacherId);
}

/** هل المدرس محظور دلوقتي؟ (block_until فاضي = حظر مفتوح) */
export function isTeacherBlocked(teacherId: string, nowMs = Date.now()): boolean {
  try {
    const row = get<any>(
      `SELECT blocked_at, block_until FROM teacher_charges WHERE teacher_user_id = ? AND blocked_at IS NOT NULL
        ORDER BY blocked_at DESC LIMIT 1`, teacherId);
    if (!row) return false;
    if (!row.block_until) return true;
    return new Date(row.block_until).getTime() > nowMs;
  } catch { return false; }
}

export function paidChargesTotal(): number {
  try {
    const row = get<any>(`SELECT COALESCE(SUM(amount_cents),0) AS t FROM teacher_charges WHERE status = 'paid'`);
    return Number(row?.t ?? 0);
  } catch { return 0; }
}

export function markChargePaid(chargeId: string) {
  run(`UPDATE teacher_charges SET status = 'paid', paid_at = ? WHERE id = ?`, nowIso(), chargeId);
}
