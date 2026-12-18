/**
 * استهلاك المدرس على كل بند بيتحسب له: المساحة، رسائل الواتساب (تسويقية/خدمية)،
 * أكواد التحقق، والرسائل التلقائية. الحدود من إعدادات المنصة أو من خطة التخزين.
 * الأرقام كلها من الداتابيز نفسها — مفيش عدّاد مزوّد.
 */
import { all, get } from "./db";
import { currentStorage, settingNumber, usedBytes } from "./storage";

export type UsageRow = {
  key: string; label: string; used: number; limit: number; remaining: number;
  unit: "bytes" | "count"; last30: number;
};

const DAY = 864e5;

function countSince(sql: string, params: any[], sinceMs: number): number {
  try {
    const row = get<any>(sql, ...params, new Date(sinceMs).toISOString());
    return Number(row?.n ?? 0);
  } catch { return 0; }
}

/** استهلاك مدرس واحد على كل البنود. */
export function teacherUsage(teacherUserId: string): UsageRow[] {
  const storage = currentStorage(teacherUserId);
  const used = usedBytes(teacherUserId);
  const quota = Number(storage?.quota_bytes ?? 0) || settingNumber("storage_free_gb", 0) * 1024 * 1024 * 1024;
  const since30 = Date.now() - 30 * DAY;

  const marketing = countSince(
    `SELECT COUNT(*) AS n FROM wa_log WHERE owner_user_id = ? AND sent_at >= ?`, [teacherUserId], since30);
  const service = countSince(
    `SELECT COUNT(*) AS n FROM wa_log WHERE owner_user_id = ? AND sent_at >= ? AND channel <> 'marketing'`, [teacherUserId], since30);
  const otp = countSince(
    `SELECT COUNT(*) AS n FROM otp_codes WHERE phone = (SELECT phone FROM users WHERE id = ?) AND created_at >= ?`, [teacherUserId], since30);
  const auto = countSince(
    `SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND created_at >= ?`, [teacherUserId], since30);

  const msgLimit = settingNumber("wa_messages_limit", 0);
  const otpLimit = settingNumber("otp_limit", 0);
  const autoLimit = settingNumber("auto_messages_limit", 0);

  return [
    { key: "storage", label: "المساحة", used, limit: quota, remaining: Math.max(0, quota - used), unit: "bytes", last30: used },
    { key: "wa_marketing", label: "رسائل واتساب تسويقية", used: marketing, limit: msgLimit, remaining: Math.max(0, msgLimit - marketing), unit: "count", last30: marketing },
    { key: "wa_service", label: "رسائل واتساب خدمية", used: service, limit: msgLimit, remaining: Math.max(0, msgLimit - service), unit: "count", last30: service },
    { key: "otp", label: "أكواد التحقق", used: otp, limit: otpLimit, remaining: Math.max(0, otpLimit - otp), unit: "count", last30: otp },
    { key: "auto", label: "رسائل تلقائية من النظام", used: auto, limit: autoLimit, remaining: Math.max(0, autoLimit - auto), unit: "count", last30: auto },
  ];
}

/** كل المدرسين في جدول واحد للأدمن. */
export function allTeachersUsage() {
  try {
    const teachers = all<any>(
      `SELECT u.id, u.full_name, u.phone FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher' ORDER BY u.full_name`
    );
    return teachers.map((t) => ({ ...t, rows: teacherUsage(t.id) }));
  } catch { return []; }
}
