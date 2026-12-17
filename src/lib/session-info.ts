import { all, nowIso } from "@/lib/db";

/** الجلسات السارية للمستخدم — للعرض في شاشة الأجهزة */
export function currentSessionInfo(userId: string) {
  return all<any>(
    `SELECT id, user_agent, created_at, last_seen_at, expires_at FROM sessions
      WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC`, userId, nowIso());
}

/** وصف مقروء للجهاز من الـuser-agent */
export function deviceLabel(ua?: string | null) {
  if (!ua) return "جهاز غير معروف";
  const s = ua.toLowerCase();
  const os = s.includes("android") ? "أندرويد" : s.includes("iphone") || s.includes("ios") ? "آيفون"
    : s.includes("windows") ? "ويندوز" : s.includes("mac os") ? "ماك" : s.includes("linux") ? "لينكس" : "";
  const br = s.includes("edg/") ? "Edge" : s.includes("chrome") && !s.includes("chromium") ? "Chrome"
    : s.includes("firefox") ? "Firefox" : s.includes("safari") ? "Safari" : "";
  return [br, os].filter(Boolean).join(" · ") || "جهاز غير معروف";
}
