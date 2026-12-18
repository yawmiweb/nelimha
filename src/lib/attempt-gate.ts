/**
 * مصدر واحد لقرار «الطالب يقدر يبدأ محاولة دلوقتي؟».
 * الشاشة والسيرفر بيستخدموا نفس الدالة، فالزرار مبيبقاش شغال لحاجة السيرفر هيرفضها.
 */
import { whenPassed, whenDeadline, whenLabel } from "./when";

export interface GateSettings {
  opens_at?: string | null;
  closes_at?: string | null;
  attempts_allowed?: number | null;
  allow_late?: boolean | null;
}

export type Gate = { canStart: boolean; reason: string | null; opensLabel: string | null };

export function attemptGate(
  settings: GateSettings,
  attemptsUsed: number,
  status: string,
  now = Date.now()
): Gate {
  const allowed = Number(settings.attempts_allowed ?? 1);
  const opensLabel = settings.opens_at ? whenLabel(settings.opens_at) : null;
  if (status !== "published") return { canStart: false, reason: "التقييم مش منشور — مش متاح للحل دلوقتي.", opensLabel };
  const opensAt = whenDeadline(settings.opens_at);
  if (opensAt !== null && now < opensAt) {
    return { canStart: false, reason: `التقييم هيفتح ${opensLabel}.`, opensLabel };
  }
  if (settings.closes_at && !settings.allow_late && whenPassed(settings.closes_at, now)) {
    return { canStart: false, reason: "انتهى موعد التقييم — التسليم المتأخر مش مسموح.", opensLabel };
  }
  if (attemptsUsed >= allowed) {
    return { canStart: false, reason: `استهلكت عدد المحاولات المسموح (${allowed}).`, opensLabel };
  }
  return { canStart: true, reason: null, opensLabel };
}
