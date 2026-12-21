import { get, run } from "@/lib/db";

/** الوضع محفوظ في الحساب نفسه، والكوكي نسخة سريعة للرسم الأول بس. */
export const THEME_COOKIE = "nelimha_theme";
export type Theme = "light" | "dark" | "system";

export function normalizeTheme(value: string | null | undefined): Theme {
  return value === "dark" || value === "system" ? value : "light";
}

/** وضع الحساب. بيرجع null لو العمود لسه مش موجود (قبل ترحيل المخطط). */
export function accountTheme(userId: string): Theme | null {
  try {
    const row = get<any>(`SELECT theme FROM users WHERE id = ?`, userId);
    return row?.theme ? normalizeTheme(row.theme) : null;
  } catch {
    return null;
  }
}

export function saveAccountTheme(userId: string, theme: Theme) {
  try {
    run(`UPDATE users SET theme = ? WHERE id = ?`, theme, userId);
  } catch {
    /* العمود لسه مش موجود: الكوكي بتفضل شغالة لحد ما الترحيل يتشغّل */
  }
}
