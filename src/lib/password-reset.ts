import crypto from "node:crypto";
import { get, id, nowIso, run } from "./db";
import { hashPassword } from "./password";

/** هل فيه وسيلة إرسال بريد مضبوطة؟ مفيش مزود بريد في المشروع حاليًا. */
export function emailSenderConfigured(): boolean {
  return Boolean(process.env.SMTP_URL || process.env.RESEND_API_KEY);
}

/**
 * بيسجل طلب استعادة. لو الحساب مش موجود مفيش أي فرق في رد الواجهة —
 * الدالة بترجع نفس الشكل في الحالتين، والفرق بس إن مفيش صف بيتسجل.
 */
export function createResetRequest(rawIdentifier: string, normalizedIdentifier: string): { recorded: boolean } {
  const user = get<any>(
    `SELECT id, email FROM users WHERE phone = ? OR (email <> '' AND email = ?)`,
    normalizedIdentifier, normalizedIdentifier
  );
  if (!user) return { recorded: false };
  // مفيش مزود بريد، فالطلب بيروح للدعم دايمًا في الوقت الحالي.
  const channel = emailSenderConfigured() && user.email ? "email" : "support";
  run(
    `INSERT INTO password_reset_requests (id, user_id, identifier, channel, status, created_at) VALUES (?,?,?,?,?,?)`,
    id("pwr"), user.id, rawIdentifier, channel, "open", nowIso()
  );
  return { recorded: true };
}

export function openResetRequests() {
  return [];
}

/** كلمة مرور قوية قابلة للنقل: 14 حرف مختلط، من غير حروف متشابهة. */
export function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(16);
  let out = "";
  for (let i = 0; i < 14; i++) out += alphabet[bytes[i] % alphabet.length];
  return `${out}!7`;
}
