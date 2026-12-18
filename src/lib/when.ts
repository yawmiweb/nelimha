/**
 * مواعيد الاختيارية بالساعة: القيمة إما «YYYY-MM-DD» (تاريخ بس) أو ISO بساعة.
 * التاريخ بس بيتفسّر في التوقيت المحلي، وآخر اليوم لو كان آخر موعد — مش نص ليل UTC.
 */
import { fmtDate, fmtDateTime } from "./format";

export type When = { at: number; dateOnly: boolean };

export function parseWhen(v?: string | null): When | null {
  if (!v) return null;
  const s = String(v);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const d = dateOnly ? new Date(`${s}T00:00:00`) : new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return { at: d.getTime(), dateOnly };
}

/** آخر لحظة في الموعد: لو تاريخ بس، آخر اليوم بتوقيتنا. */
export function whenDeadline(v?: string | null): number | null {
  const w = parseWhen(v);
  if (!w) return null;
  return w.dateOnly ? w.at + 24 * 60 * 60 * 1000 - 1 : w.at;
}

export function whenLabel(v?: string | null): string {
  const w = parseWhen(v);
  if (!w) return "";
  return w.dateOnly ? fmtDate(new Date(w.at).toISOString()) : fmtDateTime(new Date(w.at).toISOString());
}

export function whenPassed(v?: string | null, now = Date.now()): boolean {
  const d = whenDeadline(v);
  return d !== null && now > d;
}
