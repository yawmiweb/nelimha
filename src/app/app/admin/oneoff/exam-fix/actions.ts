"use server";
import { redirect } from "next/navigation";
import { get, nowIso, run, tx } from "@/lib/db";
import { requireRoles } from "@/lib/access";
import { EXAM_FIX_MARK, EXAM_FIX_PATH as P } from "./const";
import { buildSvg, fixItems } from "./plan";

export async function rebuildPagesAction() {
  await requireRoles(["admin"], P);
  const done = get<any>(`SELECT value FROM app_settings WHERE key = ?`, EXAM_FIX_MARK);
  if (done) redirect(`${P}?already=1`);
  const items = fixItems();
  if (!items.length) redirect(`${P}?none=1`);
  for (const it of items) {
    const svg = buildSvg(it);
    tx(() => {
      run(`INSERT OR REPLACE INTO media_blobs (asset_id, data) VALUES (?, ?)`, it.assetId, svg);
      run(`UPDATE media_assets SET byte_size = ? WHERE id = ?`, svg.length, it.assetId);
    });
  }
  run(`INSERT INTO app_settings (key, value) VALUES (?, ?)`, EXAM_FIX_MARK, `${items.length}|${nowIso()}`);
  redirect(`${P}?done=${items.length}`);
}
