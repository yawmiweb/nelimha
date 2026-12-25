import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { get, id, nowIso, run } from "./db";
import type { AssetRow } from "./access";
import { s3Enabled, putFileSync, getFileSync, storageKeyFor } from "./s3";
import { releaseBytes, reserveBytes, settingNumber } from "./storage";

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
const MAX_BYTES = 40 * 1024 * 1024;

/**
 * سقف الملف الواحد بيتقري من الإعدادات (storage_max_video_mb و storage_max_doc_mb)،
 * وبيرتفع تلقائيًا لما التخزين الخارجي (B2) يبقى مفعّل، لأن الملف وقتها مش
 * معتمد على قرص السيرفر اللي بيتمسح مع كل نشر.
 */
export function uploadCapMb(kind: "video" | "doc" | "other"): number {
  const external = s3Enabled;
  if (kind === "video") return settingNumber("storage_max_video_mb", external ? 300 : 40);
  if (kind === "doc") return settingNumber("storage_max_doc_mb", external ? 50 : 40);
  return settingNumber("storage_max_file_mb", 40);
}
// كل الملفات بقت بتترفع على التخزين الدائم (B2) فبتعيش بعد أي إعادة نشر.
// نسخة قاعدة البيانات بقت للملفات الصغيرة بس (صور بروفايل وإثباتات تحويل)
// عشان الداتابيز تفضل خفيفة.
const BLOB_MAX_BYTES = s3Enabled ? 3 * 1024 * 1024 : MAX_BYTES;
const BLOB_KINDS = ["pdf", "png", "jpg", "webp", "webm", "mp3"];

const KIND_BY_EXT: Record<string, { mime: string; kind: string }> = {
  pdf: { mime: "application/pdf", kind: "pdf" },
  png: { mime: "image/png", kind: "image" },
  jpg: { mime: "image/jpeg", kind: "image" },
  jpeg: { mime: "image/jpeg", kind: "image" },
  webp: { mime: "image/webp", kind: "image" },
  mp4: { mime: "video/mp4", kind: "video" },
  webm: { mime: "video/webm", kind: "video" },
  mp3: { mime: "audio/mpeg", kind: "audio" },
  m4a: { mime: "audio/mp4", kind: "audio" },
};

export function sniff(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf.subarray(0, 4).toString() === "%PDF") return "pdf";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "webp";
  if (buf.subarray(4, 8).toString() === "ftyp") return "mp4";
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "webm";
  if (buf.subarray(0, 3).toString() === "ID3") return "mp3";
  return null;
}

export interface SaveOptions {
  ownerId: string | null; policy?: string; courseId?: string | null; originalName?: string;
  /** تسجيل صوتي من المتصفح بييجي في حاوية webm/mp4، فبنحدد نوعه من الاسم بدل ما يتحسب فيديو. */
  kindHint?: "audio" | "image" | "video" | "other";
}

export function saveBuffer(buf: Buffer, opts: SaveOptions): AssetRow {
  const kind = sniff(buf);
  const bucket = kind === "mp4" || kind === "webm" ? "video" : kind === "pdf" || kind === "png" || kind === "jpg" || kind === "webp" ? "doc" : "other";
  const capMb = uploadCapMb(bucket as "video" | "doc" | "other");
  if (buf.length > capMb * 1024 * 1024) {
    // التخزين الخارجي مش متظبط: الملف الكبير هيفضل على قرص السيرفر ويروح مع أول نشر،
    // فبنرفضه برسالة صريحة بدل ما نوهم المدرس إنه اتحفظ.
    const why = s3Enabled
      ? ""
      : " التخزين الخارجي لسه مش متظبط على السيرفر ده، فالحد الآمن 40 ميجابايت. أكبر من كده ممكن يضيع مع أول نشر، فبنرفضه بدل ما نحفظه ونوهمك إنه اتحفظ.";
    throw new Error(`حجم الملف أكبر من الحد المسموح (${capMb} ميجابايت).${why}`);
  }
  // بوابة المساحة هنا، عند نقطة الكتابة الوحيدة: أي مسار رفع جديد بياخد الفحص تلقائي.
  // الفحص للمدرس بس، لأن الكوتة بتاعة اشتراك التخزين ومحدش تاني ليه كوتة.
  const ownerId = opts.ownerId;
  const teacherOwner = ownerId ? get<{ x: number }>(`SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'teacher' LIMIT 1`, ownerId) : null;
  // حجز ذرّي قبل أي كتابة: لو اتنين رفعوا في نفس اللحظة، واحد بس بياخد المساحة.
  let reserved = 0;
  if (teacherOwner && ownerId) {
    const res = reserveBytes(ownerId, buf.length);
    if (!res.ok) throw new Error(res.message!);
    reserved = buf.length;
  }
  try {
    return writeAsset(buf, opts);
  } catch (e) {
    if (reserved && ownerId) releaseBytes(ownerId, reserved);
    throw e;
  }
}

function writeAsset(buf: Buffer, opts: SaveOptions): AssetRow {
  const sniffed = sniff(buf);
  if (!sniffed) throw new Error("نوع الملف غير مدعوم. المسموح: PDF، صور، فيديو MP4/WebM، صوت.");
  let meta = KIND_BY_EXT[sniffed] ?? { mime: "application/octet-stream", kind: "other" };
  if (opts.kindHint === "audio" && (sniffed === "webm" || sniffed === "mp4")) {
    meta = { mime: sniffed === "webm" ? "audio/webm" : "audio/mp4", kind: "audio" };
  }
  const assetId = id("ast");
  const dir = path.join(UPLOAD_DIR, assetId.slice(0, 2));
  fs.mkdirSync(dir, { recursive: true });
  const storagePath = path.join(dir, `${assetId}.${sniffed}`);
  fs.writeFileSync(storagePath, buf);
  const pageCount = sniffed === "pdf" ? countPdfPages(storagePath) : null;
  // الرفع على التخزين الدائم قبل تسجيل الصف: لو الرفع فشل، العملية كلها تفشل
  // برسالة واضحة بدل ما نسجل ملف مش موجود.
  const storageKey = s3Enabled ? storageKeyFor(assetId, sniffed) : null;
  if (storageKey) putFileSync(storagePath, storageKey, meta.mime);
  run(
    `INSERT INTO media_assets (id, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, original_name, page_count, storage_key, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    assetId, opts.ownerId, meta.kind, opts.policy ?? "private", opts.courseId ?? null,
    storagePath, meta.mime, buf.length, opts.originalName ?? null, pageCount, storageKey, nowIso()
  );
  // الملفات الصغيرة بتتخزن جوه قاعدة البيانات كمان، فبتفضل بعد إعادة النشر
  // (القرص على الاستضافة المجانية مؤقت). الملفات الكبيرة بتفضل على القرص بس.
  // لازم بعد صف media_assets: media_blobs عنده مفتاح خارجي عليه، والكتابة قبله
  // كانت بتفشل بـ FOREIGN KEY constraint failed، وده كان بيضيّع كل ملف مرفوع
  // مع أول إعادة نشر.
  if (buf.length <= BLOB_MAX_BYTES && BLOB_KINDS.includes(sniffed)) {
    try { run(`INSERT OR REPLACE INTO media_blobs (asset_id, data) VALUES (?, ?)`, assetId, buf); }
    catch (e: any) { console.error("blob-save-failed", assetId, buf.length, e?.message ?? e); }
  }
  return get<AssetRow>(`SELECT * FROM media_assets WHERE id = ?`, assetId)!;
}

/** نفس الرفع، بس بيرجّع رسالة عربية بدل ما يرمي خطأ يظهر للمستخدم كصفحة خطأ إنجليزي. */
export async function trySaveUpload(file: File | null, opts: SaveOptions): Promise<{ asset: AssetRow | null; error: string | null }> {
  try {
    return { asset: await saveUpload(file, opts), error: null };
  } catch (e: any) {
    return { asset: null, error: String(e?.message ?? "مش قادر أرفع الملف ده.") };
  }
}

export async function saveUpload(file: File | null, opts: SaveOptions): Promise<AssetRow | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const buf = Buffer.from(await file.arrayBuffer());
  return saveBuffer(buf, { ...opts, originalName: opts.originalName ?? file.name });
}

/* ---------- مستند الهوية في التسجيل ---------- */
// 5 ميجابايت: صورة موبايل عادية 1 إلى 3 ميجا، وسكان PDF أقل من 2 ميجا.
// والحد ده أقل من حد التخزين في قاعدة البيانات (6 ميجا)، فالملف بيفضل موجود بعد أي إعادة نشر.
export const ID_DOC_MAX_BYTES = 5 * 1024 * 1024;
const ID_DOC_KINDS = ["pdf", "png", "jpg", "webp"];

export function checkIdDocument(buf: Buffer) {
  if (buf.length === 0) throw new Error("الملف فاضي. اختار صورة المستند تاني.");
  if (buf.length > ID_DOC_MAX_BYTES) throw new Error("حجم المستند أكبر من 5 ميجابايت. صوّره بجودة أقل أو اضغطه PDF أصغر.");
  const kind = sniff(buf);
  if (!kind || !ID_DOC_KINDS.includes(kind)) {
    throw new Error("نوع المستند غير مدعوم. المسموح: صورة JPG أو PNG أو WebP، أو ملف PDF.");
  }
  return kind;
}

export async function readIdDocument(file: FormDataEntryValue | null): Promise<{ buf: Buffer; name: string } | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > ID_DOC_MAX_BYTES) throw new Error("حجم المستند أكبر من 5 ميجابايت. صوّره بجودة أقل أو اضغطه PDF أصغر.");
  const buf = Buffer.from(await file.arrayBuffer());
  checkIdDocument(buf);
  return { buf, name: file.name };
}

export function saveIdDocument(buf: Buffer, ownerId: string, name: string): AssetRow {
  return saveBuffer(buf, { ownerId, policy: "private", originalName: name });
}

export function countPdfPages(filePath: string): number {
  try {
    const out = execFileSync("pdfinfo", [filePath], { encoding: "utf8" });
    const m = out.match(/Pages:\s+(\d+)/);
    return m ? Number(m[1]) : 1;
  } catch {
    return 1;
  }
}

export function assetPath(asset: AssetRow): string {
  return asset.storage_path;
}

/**
 * بيرجّع مسار الملف محليًا، ولو مش موجود (إعادة نشر / قرص جديد) بينزّله
 * من التخزين الدائم. بيرجّع المسار زي ما هو لو مفيش نسخة سحابية.
 */
export function ensureLocalFile(asset: AssetRow): string {
  if (fs.existsSync(asset.storage_path)) return asset.storage_path;
  const key = asset.storage_key ?? null;
  if (key && s3Enabled) {
    fs.mkdirSync(path.dirname(asset.storage_path), { recursive: true });
    if (getFileSync(key, asset.storage_path)) return asset.storage_path;
  }
  return asset.storage_path;
}

/** يحول صفحات PDF إلى صور PNG ويحفظ كل صفحة كأصل مستقل */

/** نسبة البكسلات الغامقة في صفحة PGM، بنستخدمها عشان نعرف الصفحة فاضية ولا فيها محتوى. */
function pgmInkRatio(buf: Buffer): number {
  let pos = 0;
  const tokens: string[] = [];
  const isSpace = (c: number) => c === 32 || c === 9 || c === 10 || c === 13;
  while (tokens.length < 4 && pos < buf.length) {
    while (pos < buf.length && isSpace(buf[pos])) pos++;
    if (buf[pos] === 35) { while (pos < buf.length && buf[pos] !== 10) pos++; continue; }
    let t = "";
    while (pos < buf.length && !isSpace(buf[pos])) { t += String.fromCharCode(buf[pos]); pos++; }
    if (t) tokens.push(t);
  }
  pos += 1;
  const w = Number(tokens[1] ?? 0), h = Number(tokens[2] ?? 0);
  const data = buf.subarray(pos, pos + w * h);
  if (!data.length) return 0;
  let dark = 0;
  for (let i = 0; i < data.length; i++) if (data[i] < 245) dark += 1;
  return dark / data.length;
}

/** بترجّع نسبة الحبر لكل صفحة في الملف (0 = صفحة بيضاء تمامًا). */
export function pdfPageInk(asset: AssetRow): number[] {
  const sourcePath = ensureLocalFile(asset);
  const tmpDir = path.join(UPLOAD_DIR, "renders", `${asset.id}-ink`);
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    execFileSync("pdftoppm", ["-gray", "-r", "50", "-f", "1", "-l", "60", sourcePath, path.join(tmpDir, "p")], { stdio: "ignore" });
  } catch {
    return [];
  }
  const files = fs.readdirSync(tmpDir).filter((f) => f.endsWith(".pgm")).sort((a, b) => {
    const na = Number(a.match(/(\d+)/)?.[1] ?? 0);
    const nb = Number(b.match(/(\d+)/)?.[1] ?? 0);
    return na - nb;
  });
  const ratios = files.map((f) => pgmInkRatio(fs.readFileSync(path.join(tmpDir, f))));
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  return ratios;
}

export function renderPdfPages(asset: AssetRow, policy = "question"): AssetRow[] {
  // بعد إعادة النشر الملف الأصلي مش على القرص، فبننزّله من التخزين الدائم الأول.
  const sourcePath = ensureLocalFile(asset);
  const outDir = path.join(UPLOAD_DIR, "renders", asset.id);
  fs.mkdirSync(outDir, { recursive: true });
  const prefix = path.join(outDir, "page");
  try {
    execFileSync("pdftoppm", ["-png", "-r", "140", "-f", "1", "-l", "60", sourcePath, prefix], { stdio: "ignore" });
  } catch {
    throw new Error("تعذر تحويل صفحات PDF إلى صور. تأكد أن الملف PDF سليم.");
  }
  const files = fs.readdirSync(outDir).filter((f) => f.endsWith(".png")).sort((a, b) => {
    const na = Number(a.match(/(\d+)/)?.[1] ?? 0);
    const nb = Number(b.match(/(\d+)/)?.[1] ?? 0);
    return na - nb;
  });
  const assets: AssetRow[] = [];
  files.forEach((f, idx) => {
    const full = path.join(outDir, f);
    const buf = fs.readFileSync(full);
    const pageAssetId = id("ast");
    const storagePath = path.join(outDir, `${pageAssetId}.png`);
    fs.writeFileSync(storagePath, buf);
    const pageKey = s3Enabled ? storageKeyFor(pageAssetId, "png") : null;
    if (pageKey) putFileSync(storagePath, pageKey, "image/png");
    run(
      `INSERT INTO media_assets (id, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, original_name, page_count, parent_asset_id, storage_key, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      pageAssetId, asset.owner_user_id, "image", policy, asset.course_id, storagePath, "image/png", buf.length,
      `صفحة ${idx + 1}`, null, asset.id, pageKey, nowIso()
    );
    assets.push(get<AssetRow>(`SELECT * FROM media_assets WHERE id = ?`, pageAssetId)!);
  });
  return assets;
}

export function publicUrlForAsset(assetId: string) {
  return `/api/files/${assetId}`;
}
