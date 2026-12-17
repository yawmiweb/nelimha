import crypto from "node:crypto";

/**
 * تخزين الملفات على أي مستضيف متوافق مع S3 (R2 / B2 / Wasabi / MinIO…).
 * كل حاجة بتتقرا من متغيّرات البيئة، فتغيير المستضيف إعداد مش إعادة كتابة.
 * مفيش أي مفتاح مكتوب في الكود.
 */

export interface StorageConfig {
  endpoint: string;   // https://<account>.r2.cloudflarestorage.com
  bucket: string;
  region: string;     // "auto" على R2
  key: string;
  secret: string;
  publicBase: string; // العنوان اللي الطالب بيقرا منه (دومين عام أو CDN)
}

export function storageConfig(): StorageConfig | null {
  const endpoint = process.env.S3_ENDPOINT ?? "";
  const bucket = process.env.S3_BUCKET ?? "";
  const key = process.env.S3_ACCESS_KEY_ID ?? "";
  const secret = process.env.S3_SECRET_ACCESS_KEY ?? "";
  if (!endpoint || !bucket || !key || !secret) return null;
  return {
    endpoint: endpoint.replace(/\/$/, ""),
    bucket,
    region: process.env.S3_REGION ?? "auto",
    key,
    secret,
    publicBase: (process.env.S3_PUBLIC_BASE ?? `${endpoint}/${bucket}`).replace(/\/$/, ""),
  };
}

export function storageReady(): boolean {
  return storageConfig() !== null;
}

function hmac(key: crypto.BinaryLike, data: string) {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}
function sha256(data: string) {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

/** توقيع AWS SigV4 لطلب PUT مباشر على المستضيف (من غير أي SDK). */
export function presignPut(key: string, contentType: string, expiresSec = 900): { uploadUrl: string; publicUrl: string } | null {
  const cfg = storageConfig();
  if (!cfg) return null;
  const host = new URL(cfg.endpoint).host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const canonicalUri = `/${cfg.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.key}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresSec),
    "X-Amz-SignedHeaders": "host",
  };
  const canonicalQuery = Object.keys(params).sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join("&");
  const canonicalRequest = [
    "PUT", canonicalUri, canonicalQuery, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const kDate = hmac(`AWS4${cfg.secret}`, dateStamp);
  const kRegion = hmac(kDate, cfg.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  return {
    uploadUrl: `${cfg.endpoint}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    publicUrl: `${cfg.publicBase}/${key}`,
  };
}

/** مفتاح عشوائي آمن للملف، بنفس امتداده. */
export function objectKey(originalName: string): string {
  const ext = (originalName.match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? "bin").toLowerCase();
  const stamp = new Date().toISOString().slice(0, 10);
  return `media/${stamp}/${crypto.randomBytes(12).toString("hex")}.${ext}`;
}
