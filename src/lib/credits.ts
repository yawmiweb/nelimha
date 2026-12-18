/**
 * أرصدة رسايل المدرس (واتساب / SMS).
 *
 * القواعد المتّفق عليها:
 * 1) كل اشتراك ميزة رسايل بيمنح دفعة رصيد (units_included) بصلاحية (validity_days).
 * 2) عند التجديد الباقي من الدفعة القديمة **بيتصفّر** — مش بيترحّل — والدفعة الجديدة بتبدأ كاملة.
 * 3) بعد انتهاء الصلاحية أو استهلاك الرصيد، الإرسال بيتقفل برسالة عربية واضحة.
 * 4) كل تصفير أو إقفال بيتسجل (audit) عشان يبقى واضح حصل امتى وليه.
 */
import { all, get, id, nowIso, run } from "./db";

export type Channel = "whatsapp" | "sms";

export const CHANNEL_LABELS: Record<string, string> = { whatsapp: "واتساب", sms: "رسالة SMS" };

export function channelForFeature(featureKey?: string | null): Channel | null {
  if (featureKey === "whatsapp") return "whatsapp";
  if (featureKey === "sms") return "sms";
  return null;
}

/** دفعة الرصيد السارية للمدرس على قناة معيّنة (أحدث دفعة نشطة). */
export function activeCredits(teacherUserId: string, channel: Channel) {
  try {
    return get<any>(
      `SELECT * FROM message_credits WHERE teacher_user_id = ? AND channel = ? AND status = 'active'
        ORDER BY created_at DESC LIMIT 1`, teacherUserId, channel) ?? null;
  } catch { return null; }
}

/** ملخص الرصيد: متبقي، انتهاء، وحالة واضحة بالعربي. */
export function creditsSummary(teacherUserId: string, channel: Channel) {
  const row = activeCredits(teacherUserId, channel);
  if (!row) return null;
  const total = Number(row.units_total ?? 0);
  const used = Number(row.units_used ?? 0);
  const remaining = Math.max(0, total - used);
  const expired = row.expires_at ? new Date(row.expires_at).getTime() <= Date.now() : false;
  return {
    id: row.id as string, total, used, remaining,
    expires_at: row.expires_at as string | null, expired,
    statusText: expired ? "الرصيد منتهي" : remaining === 0 ? "الرصيد خلص" : "الرصيد شغال",
  };
}

/** منح دفعة رصيد جديدة — وتصفير الباقي من الدفعات القديمة. */
export function grantCredits(opts: {
  teacherUserId: string; planId?: string | null; channel: Channel; units: number;
  validityDays: number; note?: string;
}) {
  const now = nowIso();
  const expires = opts.validityDays > 0 ? new Date(Date.now() + opts.validityDays * 864e5).toISOString() : null;
  // تصفير الباقي: الدفعات القديمة النشطة بتتقفل، والباقي مش بيترحّل.
  const old = all<any>(`SELECT id, units_total, units_used FROM message_credits WHERE teacher_user_id = ? AND channel = ? AND status = 'active'`, opts.teacherUserId, opts.channel);
  for (const row of old) {
    const leftover = Math.max(0, Number(row.units_total ?? 0) - Number(row.units_used ?? 0));
    run(`UPDATE message_credits SET status = 'replaced', closed_reason = ? WHERE id = ?`,
      `اتصفّر عند التجديد — كان فاضل ${leftover}`, row.id);
  }
  const newId = id("mcr");
  run(`INSERT INTO message_credits (id, teacher_user_id, plan_id, channel, units_total, units_used, starts_at, expires_at, status, created_at)
       VALUES (?,?,?,?,?,0,?,?,'active',?)`,
    newId, opts.teacherUserId, opts.planId ?? null, opts.channel, opts.units, now, expires, now);
  return { ok: true as const, id: newId, zeroed: old.length, expires_at: expires };
}

/** هل يقدر يبعت رسالة على القناة دي دلوقتي؟ */
export function canSend(teacherUserId: string, channel: Channel): { ok: boolean; error?: string; remaining?: number } {
  const s = creditsSummary(teacherUserId, channel);
  if (!s) return { ok: false, error: `مفيش رصيد ${CHANNEL_LABELS[channel]} عندك. اشترك في باقة الرسايل من صفحة مساحة التخزين.` };
  if (s.expired) return { ok: false, error: `رصيد ${CHANNEL_LABELS[channel]} انتهى. جدّد الباقة عشان تبعت رسايل تانية.` };
  if (s.remaining === 0) return { ok: false, error: `رصيد ${CHANNEL_LABELS[channel]} خلص. جدّد الباقة عشان تكمل.` };
  return { ok: true, remaining: s.remaining };
}

/** خصم وحدة من الرصيد بعد إرسال ناجح. */
export function consumeCredit(teacherUserId: string, channel: Channel) {
  const s = creditsSummary(teacherUserId, channel);
  if (!s) return;
  run(`UPDATE message_credits SET units_used = units_used + 1 WHERE id = ?`, s.id);
}
