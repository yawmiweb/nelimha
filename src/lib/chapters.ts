import { latinDigits } from "./format";

export type NodeChapter = { title: string; startSec: number };

/**
 * فصول الدرس بتتخزن في payload_json بتاع العنصر تحت chapters.
 * المدرس بيكتبها سطر لكل فصل بالشكل «1:30 اسم الفصل»، والمشغل بيقراها وبيعرضها.
 */
export function parseChapters(text: string): NodeChapter[] {
  const out: NodeChapter[] = [];
  for (const rawLine of String(text ?? "").split(/\r?\n/)) {
    const line = latinDigits(rawLine).trim();
    if (!line) continue;
    const m = line.match(/^(\d{1,2}(?::\d{1,2}){1,2})\s*[-:·|,]?\s*(.+)$/) || line.match(/^(.+?)\s*[|·]\s*(\d{1,2}(?::\d{1,2}){1,2})$/);
    if (!m) continue;
    const timeFirst = /^\d/.test(m[1]);
    const time = timeFirst ? m[1] : m[2];
    const title = (timeFirst ? m[2] : m[1]).trim();
    if (!title) continue;
    const parts = time.split(":").map((x) => Number(x));
    const startSec = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2]
      : parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0];
    if (!Number.isFinite(startSec)) continue;
    out.push({ title, startSec });
  }
  return out.sort((a, b) => a.startSec - b.startSec);
}

export function chaptersToText(list: NodeChapter[] | null | undefined): string {
  return (list ?? [])
    .slice()
    .sort((a, b) => a.startSec - b.startSec)
    .map((c) => `${fmtClock(c.startSec)} ${c.title}`)
    .join("\n");
}

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

/** فصول العنصر من payload_json، مرتّبة وجاهزة للمشغل. */
export function nodeChapters(node: { payload_json?: string | null } | null | undefined): NodeChapter[] {
  try {
    const payload = JSON.parse(node?.payload_json ?? "{}");
    const list = Array.isArray(payload?.chapters) ? payload.chapters : [];
    return list
      .map((c: any) => ({ title: String(c?.title ?? "").trim(), startSec: Number(c?.startSec ?? c?.start_sec ?? 0) }))
      .filter((c: NodeChapter) => c.title && Number.isFinite(c.startSec) && c.startSec >= 0)
      .sort((a: NodeChapter, b: NodeChapter) => a.startSec - b.startSec);
  } catch { return []; }
}
