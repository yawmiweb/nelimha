import crypto from "node:crypto";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

/**
 * تخزين الملفات في Backblaze B2 عبر واجهة S3 المتوافقة.
 * ليه؟ لأن الاستضافة المجانية (Render) ماعندهاش قرص ثابت، فأي ملف مرفوع
 * كان بيضيع مع أول إعادة نشر. دلوقتي الملف بيتكتب على القرص (كاش مؤقت
 * للتشغيل السريع) وبيترفع كمان على الـbucket، والقراءة بترجع للـbucket لو
 * الملف مش موجود محليًا.
 *
 * الباكيت خاص (Private) ومفيش أي رابط عام: القراءة كلها بتعدي على /api/files
 * بعد فحص الصلاحية، والرابط الموقّع بيتولد لحظيًا على السيرفر وبينتهي بعد دقايق.
 */

const ENDPOINT = (process.env.B2_ENDPOINT ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
const REGION = process.env.B2_REGION ?? (ENDPOINT.split(".")[1] ?? "us-east-005");
const KEY_ID = process.env.B2_KEY_ID ?? "";
const APP_KEY = process.env.B2_APP_KEY ?? "";
const BUCKET = process.env.B2_BUCKET ?? "";

export const s3Enabled = Boolean(ENDPOINT && KEY_ID && APP_KEY && BUCKET);

const SERVICE = "s3";

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function amzDate(now = new Date()) {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { full: iso, short: iso.slice(0, 8) };
}

/** ترميز كل مقطع من المسار زي ما AWS بيتوقع (RFC 3986) */
function encodePath(path: string): string {
  return path
    .split("/")
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()))
    .join("/");
}

function signingKey(shortDate: string) {
  return hmac(hmac(hmac(hmac("AWS4" + APP_KEY, shortDate), REGION), SERVICE), "aws4_request");
}

function objectPath(key: string) {
  return `/${BUCKET}/${encodePath(key)}`;
}

export function storageKeyFor(assetId: string, ext: string) {
  return `assets/${assetId.slice(0, 2)}/${assetId}.${ext}`;
}

export type Range = { start: number; end: number };

/**
 * رفع ملف من القرص. متزامن عن قصد: كل مسارات الرفع في المنصة متزامنة
 * (saveBuffer/saveIdDocument)، فبدل ما نغيّر توقيع كل الدوال بنستخدم curl
 * بنفس طريقة طبقة قاعدة البيانات. الملف اللي فشل رفعه بيرجع خطأ واضح
 * والصف مش بيتسجل، فمفيش ملف «مرفوع» وهو مش موجود.
 */
export function putFileSync(localPath: string, key: string, contentType: string): void {
  if (!s3Enabled) throw new Error("التخزين السحابي غير مُهيّأ.");
  const body = fs.readFileSync(localPath);
  const payloadHash = sha256Hex(body);
  const { full, short } = amzDate();
  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${ENDPOINT}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${full}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    "PUT",
    objectPath(key),
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = `${short}/${REGION}/${SERVICE}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", full, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = crypto.createHmac("sha256", signingKey(short)).update(stringToSign, "utf8").digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${KEY_ID}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const args = [
    "-sS",
    "--fail-with-body",
    "--max-time", "600",
    "-X", "PUT",
    "--upload-file", localPath,
    "-H", `Content-Type: ${contentType}`,
    "-H", `x-amz-content-sha256: ${payloadHash}`,
    "-H", `x-amz-date: ${full}`,
    "-H", `Authorization: ${authorization}`,
    "-H", "Expect:",
    "-w", "%{http_code}",
    "-o", "/dev/null",
    `https://${ENDPOINT}${objectPath(key)}`,
  ];
  const out = execFileSync("curl", args, { encoding: "utf8", timeout: 620_000 });
  const status = Number((out || "").trim().slice(-3));
  if (!(status >= 200 && status < 300)) throw new Error(`فشل رفع الملف للتخزين (HTTP ${status || "?"}).`);
}

/** تحميل ملف من التخزين إلى مسار محلي (لبناء صور صفحات PDF بعد إعادة النشر) */
export function getFileSync(key: string, localPath: string): boolean {
  if (!s3Enabled) return false;
  try {
    execFileSync("curl", [
      "-sS", "--fail", "--max-time", "600",
      "-o", localPath,
      getSignedUrl(key, 900),
    ], { encoding: "utf8", timeout: 620_000 });
    return fs.existsSync(localPath) && fs.statSync(localPath).size > 0;
  } catch {
    return false;
  }
}

export function deleteFileSync(key: string): void {
  if (!s3Enabled) return;
  const { full, short } = amzDate();
  const payloadHash = sha256Hex("");
  const canonicalHeaders = `host:${ENDPOINT}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${full}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = ["DELETE", objectPath(key), "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${short}/${REGION}/${SERVICE}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", full, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = crypto.createHmac("sha256", signingKey(short)).update(stringToSign, "utf8").digest("hex");
  try {
    execFileSync("curl", [
      "-sS", "--fail", "--max-time", "60", "-X", "DELETE",
      "-H", `x-amz-content-sha256: ${payloadHash}`,
      "-H", `x-amz-date: ${full}`,
      "-H", `Authorization: AWS4-HMAC-SHA256 Credential=${KEY_ID}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      `https://${ENDPOINT}${objectPath(key)}`,
    ], { encoding: "utf8", timeout: 65_000 });
  } catch { /* الحذف مش حرج: الصف هو اللي بيحدد الظهور */ }
}

/** رابط GET موقّع قصير العمر — بيستخدمه السيرفر نفسه (مش بيتسرّب للمتصفح) */
export function getSignedUrl(key: string, expiresSeconds = 300): string {
  const { full, short } = amzDate();
  const scope = `${short}/${REGION}/${SERVICE}/aws4_request`;
  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${KEY_ID}/${scope}`,
    "X-Amz-Date": full,
    "X-Amz-Expires": String(expiresSeconds),
    "X-Amz-SignedHeaders": "host",
  };
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`)
    .join("&");
  const canonicalRequest = [
    "GET",
    objectPath(key),
    canonicalQuery,
    `host:${ENDPOINT}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", full, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = crypto.createHmac("sha256", signingKey(short)).update(stringToSign, "utf8").digest("hex");
  return `https://${ENDPOINT}${objectPath(key)}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
