"use server";
import { redirect } from "next/navigation";
import { get, nowIso, run, tx } from "@/lib/db";
import { requireRoles } from "@/lib/access";
import { EXAM_PAGES_MARK, EXAM_PAGES_PATH as P } from "./const";
import { buildSvg, plan } from "./plan";

export async function rebuildExamPagesAction() {
  await requireRoles(["admin"], P);
  // مرة واحدة بس: لو العلامة موجودة، مفيش أي كتابة تانية.
  const done = get<any>(`SELECT value FROM app_settings WHERE key = ?`, EXAM_PAGES_MARK);
  if (done) redirect(`${P}?already=1`);

  const items = plan().filter((it) => !it.hasBytes);
  if (!items.length) redirect(`${P}?none=1`);

  let fixed = 0;
  for (const it of items) {
    const svg = buildSvg(it);
    tx(() => {
      run(`INSERT OR REPLACE INTO media_blobs (asset_id, data) VALUES (?, ?)`, it.assetId, svg);
      run(`UPDATE media_assets SET mime = ?, kind = ?, byte_size = ?, original_name = ?, page_count = ? WHERE id = ?`,
        "image/svg+xml", "image", svg.length, `صفحة سؤال ${it.position}.svg`, 1, it.assetId);
    });
    fixed++;
  }
  run(`INSERT INTO app_settings (key, value) VALUES (?, ?)`, EXAM_PAGES_MARK, `${fixed}|${nowIso()}`);
  redirect(`${P}?done=${fixed}`);
}
