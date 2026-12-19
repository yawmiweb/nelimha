"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { addNote, clearPage, removeNote } from "@/lib/pdf-notes";

/**
 * تعليقات PDF للطالب: بتتحفظ على حسابه هو بس، ولازم يكون شايف الملف أصلًا.
 * الصلاحية بتتفحص من مسار الملف نفسه (canAccessAsset) مش من رقم الملف اللي جاي من الفورم.
 */
export async function savePdfNoteAction(input: {
  assetId: string; page: number; kind: "pen" | "highlight"; color: string; width: number; points: [number, number][];
}) {
  const user = await requireUser("/app/student");
  const { getAsset, canAccessAsset } = await import("@/lib/access");
  const asset = getAsset(String(input.assetId));
  if (!asset || !canAccessAsset(user, asset)) return { error: "الملف مش متاح لحسابك." };
  const pts = (input.points ?? []).slice(0, 2000).filter((p) => Array.isArray(p) && p.length === 2);
  if (pts.length < 2) return { error: "الخط قصير جدًا." };
  const page = Math.max(1, Math.min(5000, Number(input.page) || 1));
  const kind = input.kind === "highlight" ? "highlight" : "pen";
  const color = /^#[0-9a-f]{6}$/i.test(String(input.color)) ? String(input.color) : "#6d3fe0";
  const width = Math.max(1, Math.min(12, Number(input.width) || 3));
  const id = addNote(user.id, String(input.assetId), { page, kind, color, width, points: pts as [number, number][] });
  revalidatePath("/app/student");
  return { id };
}

export async function deletePdfNoteAction(noteId: string) {
  const user = await requireUser("/app/student");
  const changed = removeNote(user.id, String(noteId));
  return { ok: changed > 0 };
}

export async function clearPdfPageAction(assetId: string, page: number) {
  const user = await requireUser("/app/student");
  const changed = clearPage(user.id, String(assetId), Number(page) || 1);
  return { ok: changed >= 0 };
}
