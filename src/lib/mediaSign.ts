import crypto from "node:crypto";

/**
 * توقيع روابط الفيديو: الرابط بيبقى صالح لصاحبه ولبند المحتوى اللي اتولد منه وبس،
 * وله وقت انتهاء. المسار بيرفض أي طلب من غير توقيع سليم، فمشاركة الرابط برّه
 * مش بتشتغل عند حد تاني ولا بعد ما الوقت يخلص.
 */
const SECRET = process.env.MEDIA_SIGN_SECRET ?? process.env.SESSION_SECRET ?? "nelimha-media-sign-v1";

export const MEDIA_TTL_SEC = 30 * 60;

function hmac(assetId: string, userId: string, nodeId: string, exp: number): string {
  return crypto.createHmac("sha256", SECRET)
    .update(`${assetId}|${userId}|${nodeId}|${exp}`)
    .digest("hex")
    .slice(0, 32);
}

export function signedMediaUrl(assetId: string, userId: string, nodeId: string, ttlSec = MEDIA_TTL_SEC) {
  const exp = Math.floor(Date.now() / 1000) + Math.max(60, ttlSec);
  const sig = hmac(assetId, userId, nodeId, exp);
  const qs = new URLSearchParams({ u: userId, n: nodeId, e: String(exp), s: sig });
  return { url: `/api/files/${assetId}?${qs.toString()}`, exp: exp * 1000 };
}

export function verifyMediaSignature(assetId: string, q: { u?: string | null; n?: string | null; e?: string | null; s?: string | null }) {
  const u = String(q.u ?? "");
  const n = String(q.n ?? "");
  const e = Number(q.e ?? 0);
  const s = String(q.s ?? "");
  if (!u || !n || !s || !Number.isFinite(e)) return { ok: false as const, reason: "التوقيع ناقص" };
  if (e * 1000 < Date.now()) return { ok: false as const, reason: "الرابط انتهت صلاحيته. حدّث الصفحة." };
  const want = hmac(assetId, u, n, e);
  const a = Buffer.from(want);
  const b = Buffer.from(s);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false as const, reason: "التوقيع مش صحيح" };
  return { ok: true as const, userId: u, nodeId: n, exp: e };
}
