import fs from "fs";
import path from "path";
import { all, get, run, tx } from "./db";
import { UPLOAD_DIR } from "./media";
import { releaseBytes } from "./storage";

/**
 * تنضيف ملف من التخزين بأمان.
 * القاعدة: مفيش ملف بيتشال وهو لسه مستخدم، ومفيش مساحة بتترجّع قبل ما الملف
 * يبقى بره مكانه. وبدل المسح النهائي الملف بيتنقل لسلة داخل مجلد الرفع،
 * فالحذف بالغلط ينفع يترجع.
 */

/** كل الأعمدة اللي ممكن تشاور على ملف، بتتقرا من قاعدة البيانات نفسها عشان مفيش عمود يتنسى. */
function assetColumns(): { t: string; c: string }[] {
  try {
    return all<{ t: string; c: string }>(
      `SELECT m.name AS t, p.name AS c
         FROM sqlite_master m JOIN pragma_table_info(m.name) p
        WHERE m.type = 'table' AND p.name LIKE '%asset_id%'
          AND NOT (m.name = 'media_assets' AND p.name = 'parent_asset_id')`
    );
  } catch { return []; }
}

/** بيعدّ كل الأماكن اللي لسه بتستخدم الملف. */
export function assetUsage(assetId: string): { table: string; column: string; count: number }[] {
  const out: { table: string; column: string; count: number }[] = [];
  for (const { t, c } of assetColumns()) {
    try {
      const n = Number(get<any>(`SELECT COUNT(*) AS c FROM "${t}" WHERE "${c}" = ?`, assetId)?.c ?? 0);
      if (n > 0) out.push({ table: t, column: c, count: n });
    } catch { /* جدول أو عمود مش متاح: بنتخطاه */ }
  }
  return out;
}

function trashDir(assetId: string) {
  const day = new Date().toISOString().slice(0, 10);
  return path.join(UPLOAD_DIR, "trash", day, assetId);
}

/** بينقل ملف لمكان مؤقت. بيرجّع المسار الجديد، أو null لو مفيش ملف على القرص. */
function moveToTrash(assetId: string, filePath: string): string | null {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const dir = trashDir(assetId);
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, path.basename(filePath));
  try {
    fs.renameSync(filePath, dest);
  } catch {
    fs.copyFileSync(filePath, dest);
    fs.unlinkSync(filePath);
  }
  return dest;
}

export interface AssetDeleteResult {
  ok: boolean;
  reason?: "in-use" | "file" | "db" | "missing";
  used?: { table: string; column: string; count: number }[];
  released?: number;
  trash?: string[];
}

/**
 * بيحذف الملف ومساحته لو مفيش أي حاجة بتستخدمه.
 * لو أي خطوة فشلت، الملفات بترجع لمكانها والمستخدِم بيعرف إن المساحة مارجعتش.
 */
export function deleteAssetIfUnused(assetId: string): AssetDeleteResult {
  const asset = get<any>(`SELECT id, owner_user_id, byte_size, storage_path, storage_key FROM media_assets WHERE id = ?`, assetId);
  if (!asset) return { ok: false, reason: "missing" };

  const used = assetUsage(assetId);
  if (used.length) return { ok: false, reason: "in-use", used };

  const kids = all<any>(`SELECT id, byte_size, storage_path FROM media_assets WHERE parent_asset_id = ?`, assetId);
  const files = [asset, ...kids].map((a) => ({ id: a.id as string, path: a.storage_path as string }));

  // 1) الملفات بتتنقل الأول. لو النقل فشل، مفيش أي حاجة بتتغير.
  const moved: { id: string; from: string; to: string }[] = [];
  try {
    for (const f of files) {
      const to = moveToTrash(f.id, f.path);
      if (to) moved.push({ id: f.id, from: f.path, to });
    }
  } catch {
    for (const m of moved) { try { fs.renameSync(m.to, m.from); } catch {} }
    return { ok: false, reason: "file" };
  }

  // 2) الصفوف بتتشال في معاملة واحدة، ولو فشلت الملفات بترجع.
  const total = [asset, ...kids].reduce((s, a) => s + (Number(a.byte_size) || 0), 0);
  try {
    tx(() => {
      for (const k of kids) {
        run(`DELETE FROM media_blobs WHERE asset_id = ?`, k.id);
        run(`DELETE FROM media_assets WHERE id = ?`, k.id);
      }
      run(`DELETE FROM media_blobs WHERE asset_id = ?`, asset.id);
      run(`DELETE FROM media_assets WHERE id = ?`, asset.id);
    });
  } catch {
    for (const m of moved) { try { fs.renameSync(m.to, m.from); } catch {} }
    return { ok: false, reason: "db" };
  }

  // 3) بعد ما الملف بقى بره مكانه والصفوف اتشالت، بنرجّع المساحة.
  releaseBytes(asset.owner_user_id, total);
  return { ok: true, released: total, trash: moved.map((m) => m.to) };
}

/**
 * سلة الحذف بتتفضّى بعد مدة، وإلا هتاكل القرص. المدة الافتراضية 30 يوم،
 * وبتتنضّف من نفس المجدول اللي بيدير المساحة (مفيش عملية زيادة).
 */
export const TRASH_KEEP_DAYS = Number(process.env.TRASH_KEEP_DAYS ?? 30);

export function purgeTrash(nowMs = Date.now()): { removed: number; dirs: string[] } {
  const root = path.join(UPLOAD_DIR, "trash");
  if (!fs.existsSync(root)) return { removed: 0, dirs: [] };
  const cutoff = nowMs - TRASH_KEEP_DAYS * 86400000;
  const removedDirs: string[] = [];
  let removed = 0;
  for (const day of fs.readdirSync(root)) {
    const dayPath = path.join(root, day);
    let stat: fs.Stats;
    try { stat = fs.statSync(dayPath); } catch { continue; }
    if (!stat.isDirectory()) continue;
    const stamp = Date.parse(`${day}T00:00:00Z`);
    const expired = Number.isFinite(stamp) ? stamp < cutoff : stat.mtimeMs < cutoff;
    if (!expired) continue;
    for (const assetDir of fs.readdirSync(dayPath)) {
      const p = path.join(dayPath, assetDir);
      try {
        if (fs.statSync(p).isDirectory()) {
          removed += fs.readdirSync(p).length;
          fs.rmSync(p, { recursive: true, force: true });
        } else {
          fs.rmSync(p, { force: true });
          removed += 1;
        }
      } catch { /* ملف مقفول: بنسيبه للدورة الجاية */ }
    }
    try { fs.rmdirSync(dayPath); removedDirs.push(day); } catch {}
  }
  return { removed, dirs: removedDirs };
}
