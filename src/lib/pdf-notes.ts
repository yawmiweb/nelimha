import { all, get, id, nowIso, run } from "./db";

/**
 * تعليقات الطالب على ملف PDF: قلم وتظليل، محفوظة لكل طالب لكل ملف على حدة.
 * الإحداثيات بتتخزن نسبة (0 إلى 1) عشان ترسم زي ما هي على أي مقاس شاشة.
 */
export interface PdfNote {
  id: string; asset_id: string; page: number; kind: "pen" | "highlight";
  color: string; width: number; points: [number, number][];
}

export function notesFor(userId: string, assetId: string): PdfNote[] {
  try {
    return all<any>(
      `SELECT id, asset_id, page, kind, color, width, points_json FROM pdf_annotations
        WHERE user_id = ? AND asset_id = ? ORDER BY created_at`, userId, assetId
    ).map((r) => ({
      id: r.id, asset_id: r.asset_id, page: Number(r.page), kind: r.kind,
      color: r.color, width: Number(r.width), points: safePoints(r.points_json),
    }));
  } catch {
    return [];
  }
}

function safePoints(raw: string): [number, number][] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => Array.isArray(p) && p.length === 2).map((p) => [Number(p[0]), Number(p[1])] as [number, number]);
  } catch { return []; }
}

export function addNote(userId: string, assetId: string, note: Omit<PdfNote, "id" | "asset_id">) {
  const noteId = id("pnote");
  run(`INSERT INTO pdf_annotations (id, user_id, asset_id, page, kind, color, width, points_json, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    noteId, userId, assetId, note.page, note.kind, note.color, note.width, JSON.stringify(note.points), nowIso());
  return noteId;
}

export function removeNote(userId: string, noteId: string) {
  const row = get<any>(`SELECT id FROM pdf_annotations WHERE id = ? AND user_id = ?`, noteId, userId);
  if (!row) return 0;
  return run(`DELETE FROM pdf_annotations WHERE id = ?`, noteId).changes;
}

export function clearPage(userId: string, assetId: string, page: number) {
  return run(`DELETE FROM pdf_annotations WHERE user_id = ? AND asset_id = ? AND page = ?`, userId, assetId, page).changes;
}
