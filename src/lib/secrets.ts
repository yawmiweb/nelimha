/**
 * تشفير الأسرار (توكنات المزوّدين) — AES-256-GCM بمفتاح من البيئة.
 *
 * القاعدة: لو SECRETS_KEY مش موجود في الإنتاج، بنرفض التشفير والتخزين خالص.
 * مفيش تخزين نص صريح ولا حل وسط، حتى لو ده وقف الميزة.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const KEY_FILE = ".secrets-key";
const isProd = () => process.env.NODE_ENV === "production";

function readKey(): Buffer {
  const raw = String(process.env.SECRETS_KEY ?? "").trim();
  if (raw) {
    const buf = Buffer.from(raw, "base64");
    if (buf.length !== 32) throw new Error("مفتاح التشفير لازم يكون 32 بايت بالظبط.");
    return buf;
  }
  if (isProd()) throw new Error("مفتاح التشفير مش متظبط — تشفير الأسرار مقفول في الإنتاج.");
  // تطوير محلي بس: مفتاح في ملف متجاهل بالـgit
  const path = join(process.cwd(), KEY_FILE);
  if (existsSync(path)) {
    const buf = Buffer.from(readFileSync(path, "utf8").trim(), "base64");
    if (buf.length === 32) return buf;
  }
  const fresh = randomBytes(32);
  writeFileSync(path, fresh.toString("base64"), { mode: 0o600 });
  return fresh;
}

/** جاهزية التشفير — بتتستخدم في الواجهة عشان تقول للمشرف إن المفتاح ناقص. */
export function secretsReady(): boolean {
  try { readKey(); return true; } catch { return false; }
}

/** تشفير سرّ: بيرجّع iv.tag.cipher بـ base64. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(".");
}

/** فك التشفير — بيرمي لو المفتاح اتغير أو البيانات اتلاعبت. */
export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = String(payload ?? "").split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("السرّ المشفّر تالف.");
  const decipher = createDecipheriv("aes-256-gcm", readKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

/** آخر 4 حروف بس — للعرض والتأكيد، من غير ما السرّ يظهر. */
export function last4(value: string): string {
  const v = String(value ?? "");
  return v.length <= 4 ? "…" : v.slice(-4);
}
