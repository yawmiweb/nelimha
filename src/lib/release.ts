/**
 * مصدر واحد لموعد نزول المحاضرة:
 * تعديل فردي → موعد شامل للكورس → جدول الأيام والأوقات → مفتوحة على طول.
 */
import { all, get } from "./db";
import { parseWhen } from "./when";

export type Slot = { id: string; weekday: number; time_hhmm: string };

export function scheduleSlots(courseId: string): Slot[] {
  try {
    return all<any>(
      `SELECT id, weekday, time_hhmm FROM course_schedule_slots WHERE course_id = ? ORDER BY weekday, time_hhmm`,
      courseId
    );
  } catch { return []; }
}

export function courseReleaseAll(courseId: string): string | null {
  try {
    return get<any>(`SELECT release_all_at FROM courses WHERE id = ?`, courseId)?.release_all_at ?? null;
  } catch { return null; }
}

export function overrideOf(lectureId: string): { set: boolean; at: string | null } {
  try {
    const row = get<any>(`SELECT release_at FROM lecture_release_overrides WHERE lecture_id = ?`, lectureId);
    if (!row) return { set: false, at: null };
    return { set: true, at: row.release_at ?? null };
  } catch { return { set: false, at: null }; }
}

/** أول موعد بعد بداية الكورس للخانة رقم n في الجدول. */
function slotOccurrence(startIso: string, weekday: number, hhmm: string, n: number): string {
  const start = new Date(startIso);
  const [hh, mm] = hhmm.split(":").map(Number);
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate(), hh || 0, mm || 0, 0, 0);
  while (d.getDay() !== weekday) d.setDate(d.getDate() + 1);
  d.setDate(d.getDate() + 7 * Math.max(0, n));
  return d.toISOString();
}

/**
 * موعد نزول محاضرة معيّنة. lectureIndex = ترتيبها في الكورس (يبدأ من 1).
 */
export function releaseAtFor(course: any, lectureId: string, lectureIndex: number): { at: string | null; source: "override" | "all" | "schedule" | "open" } {
  const ov = overrideOf(lectureId);
  if (ov.set) return { at: ov.at, source: "override" };
  const allAt = course?.release_all_at ?? null;
  if (allAt) return { at: allAt, source: "all" };
  const slots = scheduleSlots(course.id);
  if (course?.schedule_enabled && slots.length) {
    const slot = slots[(Math.max(1, lectureIndex) - 1) % slots.length];
    const round = Math.floor((Math.max(1, lectureIndex) - 1) / slots.length);
    return { at: slotOccurrence(course.created_at ?? new Date().toISOString(), slot.weekday, slot.time_hhmm, round), source: "schedule" };
  }
  return { at: null, source: "open" };
}

/** المحاضرة نزلت؟ (من غير موعد = نازلة على طول) */
export function isReleased(at: string | null, now = Date.now()): boolean {
  if (!at) return true;
  const w = parseWhen(at);
  return !w || now >= w.at;
}

export const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
