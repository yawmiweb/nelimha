/**
 * مصدر واحد لقرار «النتيجة متاحة تشوفها؟» — الطالب وولي الأمر والإشعارات
 * كلهم بيسألوا الدالة دي، عشان إعداد المدرس يحكم المنصة كلها بالتساوي.
 */
import { whenDeadline, whenLabel } from "./when";

export interface ScoreSettings {
  show_score?: string | null;
  result_at?: string | null;
  show_answers?: boolean | null;
}

export function resultVisibility(settings: ScoreSettings, attemptStatus: string, now = Date.now()) {
  const mode = settings.show_score ?? "immediate";
  const at = whenDeadline(settings.result_at);
  const scheduledReady = mode === "scheduled" && at !== null && now >= at;
  const showScore = mode === "immediate"
    || (mode === "after_grading" && (attemptStatus === "graded" || attemptStatus === "submitted"))
    || scheduledReady;
  const showAnalysis = settings.show_answers !== false && showScore;
  const hint = showScore
    ? null
    : mode === "scheduled" && settings.result_at
      ? `النتيجة هتظهر ${whenLabel(settings.result_at)}`
      : "النتيجة قيد التصحيح";
  return { showScore, showAnalysis, hint };
}
