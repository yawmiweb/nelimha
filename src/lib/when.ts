/**
 * مواعيد الاختيارية بالساعة: القيمة إما «YYYY-MM-DD» (تاريخ بس) أو ISO بساعة.
 * التاريخ بس بيتفسّر في التوقيت المحلي، وآخر اليوم لو كان آخر موعد — مش نص ليل UTC.
 */
import { fmtDate, fmtDateTime } from "./format";
import { cairoToIso } from "./tz";

export type When = { at: number; dateOnly: boolean };

export function parseWhen(v?: string | null): When | null {
  if (!v) return null;
  const s = String(v);
  // تاريخ مخزّن لوحده، أو ISO نص الليل UTC (قيم قديمة اتخزنت قبل ما نفصل التاريخ عن الساعة).
  const midnightUtc = /T00:00(:00)?(\.000)?Z$/.test(s);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s) || midnightUtc;
  // التاريخ بس بيتفسّر نص ليل بتوقيت مصر، مش نص ليل UTC.
  const d = dateOnly ? new Date(cairoToIso(s.slice(0, 10))) : new Date(s);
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
