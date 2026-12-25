import crypto from "node:crypto";
import { cookies } from "next/headers";
import { all, get, id, nowIso, run } from "./db";

export const SESSION_COOKIE = process.env.SESSION_COOKIE ?? "nelimha_session";
import { THEME_COOKIE, accountTheme } from "@/lib/theme";
const SESSION_DAYS = 30;

export type Role = "student" | "parent" | "teacher" | "teacher_team" | "academy" | "freelancer" | "admin" | "support"; // academy: دور متوقف، باقي في النوع للرجوع له

export interface SessionUser {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  status: string;
  phone_verified_at: string | null;
  avatar_asset_id?: string | null;
  is_demo: boolean;
  roles: { role: Role; scope_type: string; scope_id: string | null }[];
  primary_role: Role;
}

export { hashPassword, verifyPassword } from "./password";

/* ---------- sessions ---------- */
export function sha256(v: string) {
  return crypto.createHash("sha256").update(v).digest("hex");
}

/**
 * جهاز واحد لكل حساب، مفيش استثناءات: أول ما حد بيسجّل دخول من جهاز تاني،
 * كل الجلسات القديمة بتتقفل من السيرفر في نفس اللحظة، والجهاز القديم بيطلع
 * برسالة واضحة في أول طلب جاي. الإدخال بيحصل قبل الحذف فمفيش لحظة صفر جلسات.
 */
function invalidateOtherSessions(userId: string, keepId: string) {
  run(`DELETE FROM sessions WHERE user_id = ? AND id <> ?`, userId, keepId);
}

export async function createSession(userId: string, userAgent?: string | null) {
  const token = crypto.randomBytes(32).toString("hex");
  const sessionId = id("ses");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  // الإدخال الأول وبعده الحذف: مفيش لحظة الجلسة فيها صفر صفوف.
  run(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, created_at, expires_at, last_seen_at) VALUES (?,?,?,?,?,?,?)`,
    sessionId, userId, sha256(token), userAgent ?? null, nowIso(), expires, nowIso()
  );
  invalidateOtherSessions(userId, sessionId);
  const jar = await cookies();
  // الوضع بقى تابع للحساب: أي جهاز يدخل بيه بياخد نفس وضع صاحبه.
  const saved = accountTheme(userId);
  if (saved) jar.set(THEME_COOKIE, saved, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: new Date(expires),
    // الموقع في الإنتاج بيشتغل على https دايمًا، والتطوير المحلي على http.
    secure: process.env.NODE_ENV === "production",
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) run(`DELETE FROM sessions WHERE token_hash = ?`, sha256(token));
  jar.delete(SESSION_COOKIE);
}

/**
 * قراءة الجلسة من غير فلتر حالة الحساب. الحساب اللي لسه تحت المراجعة عنده جلسة
 * سليمة، والفرق بينه وبين الجلسة الملغية مهم: الأول بيتودّى لشاشة طلبه،
 * والتاني بس هو اللي بيقول «اتفتح على جهاز تاني».
 */
export async function getSessionLookup(): Promise<{ user: SessionUser | null; inactive: boolean }> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return { user: null, inactive: false };
  const row = get<any>(
    `SELECT u.*, s.id AS session_id, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`, sha256(token)
  );
  if (!row) return { user: null, inactive: false };
  if (new Date(row.expires_at).getTime() < Date.now()) {
    run(`DELETE FROM sessions WHERE id = ?`, row.session_id);
    return { user: null, inactive: false };
  }
  const roles = all<{ role: Role; scope_type: string; scope_id: string | null }>(
    `SELECT role, scope_type, scope_id FROM user_roles WHERE user_id = ?`, row.id
  );
  // فريق المدرس قبل دور المدرس: حساب عنده الدورين بيشتغل بحساب المدرس اللي ضافه،
  // فبيته صفحة تخصصه مش لوحة المدرس الكاملة.
  const priority: Role[] = ["admin", "support", "teacher_team", "teacher", "freelancer", "parent", "student"];
  const preferred = jar.get("nelimha_active_role")?.value as Role | undefined;
  const primary =
    (preferred && roles.some((x) => x.role === preferred) ? preferred : undefined) ??
    priority.find((r) => roles.some((x) => x.role === r)) ??
    "student";
  return {
    inactive: row.status !== "active",
    user: {
      id: row.id, full_name: row.full_name, phone: row.phone, email: row.email,
      status: row.status, phone_verified_at: row.phone_verified_at, avatar_asset_id: row.avatar_asset_id ?? null, roles, primary_role: primary,
      is_demo: Number(row.is_demo ?? 0) === 1,
    },
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const look = await getSessionLookup();
  return look.user && !look.inactive ? look.user : null;
}

export function hasRole(user: SessionUser | null, ...roles: Role[]): boolean {
  if (!user) return false;
  return user.roles.some((r) => roles.includes(r.role));
}

/* ---------- OTP (sandbox) ---------- */
export const OTP_SANDBOX = process.env.OTP_SANDBOX !== "false";

export function requestOtp(phone: string) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expires = new Date(Date.now() + 10 * 60_000).toISOString();
  const recent = get<any>(`SELECT created_at FROM otp_codes WHERE phone = ? ORDER BY created_at DESC LIMIT 1`, phone);
  if (recent && Date.now() - new Date(recent.created_at).getTime() < 30_000) {
    return { ok: false as const, error: "تم إرسال رمز قبل قليل. انتظر 30 ثانية قبل إعادة المحاولة." };
  }
  run(`INSERT INTO otp_codes (id, phone, code_hash, purpose, expires_at, created_at) VALUES (?,?,?,?,?,?)`,
    id("otp"), phone, sha256(code), "verify_phone", expires, nowIso());
  // في الإنتاج: هنا يُستدعى مزود SMS. لا نعلن الإرسال إن لم يتم.
  return { ok: true as const, code: OTP_SANDBOX ? code : null };
}

export const SANDBOX_OTP_CODE = "123456";

export function verifyOtp(phone: string, code: string) {
  // وضع Sandbox للتطوير فقط: رمز ثابت معروف. في الإنتاج يجب ضبط مزود SMS وإطفاء OTP_SANDBOX.
  if (OTP_SANDBOX && code.trim() === SANDBOX_OTP_CODE) {
    run(`UPDATE otp_codes SET consumed_at = ? WHERE phone = ? AND consumed_at IS NULL`, nowIso(), phone);
    return { ok: true as const };
  }
  const row = get<any>(`SELECT * FROM otp_codes WHERE phone = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`, phone);
  if (!row) return { ok: false as const, error: "لا يوجد رمز فعال لهذا الرقم." };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false as const, error: "انتهت صلاحية الرمز. اطلب رمزًا جديدًا." };
  if (row.attempts >= 5) return { ok: false as const, error: "تجاوزت عدد المحاولات. اطلب رمزًا جديدًا." };
  if (row.code_hash !== sha256(code)) {
    run(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?`, row.id);
    return { ok: false as const, error: "الرمز غير صحيح." };
  }
  run(`UPDATE otp_codes SET consumed_at = ? WHERE id = ?`, nowIso(), row.id);
  return { ok: true as const };
}
