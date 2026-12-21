"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { all, get, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sha256 } from "@/lib/auth";
import { THEME_COOKIE, saveAccountTheme } from "@/lib/theme";

import { notificationKeysFor } from "@/lib/notification-types";

export async function saveMyPrefsAction(formData: FormData) {
  const user = await requireUser("/app/settings");
  // بس الأنواع اللي دور المستخدم بيستقبلها فعلاً، الباقي بيسيب صفّه زي ما هو.
  for (const t of notificationKeysFor(user.primary_role)) {
    const enabled = formData.get(`pref_${t}`) ? 1 : 0;
    run(
      `INSERT INTO notification_preferences (user_id, type, channel, enabled) VALUES (?,?,?,?)
       ON CONFLICT(user_id, type, channel) DO UPDATE SET enabled = excluded.enabled`,
      user.id, t, "in_app", enabled
    );
  }
  const email = String(formData.get("email") ?? "").trim();
  if (email) run(`UPDATE users SET email = ? WHERE id = ?`, email, user.id);
  audit(user.id, "settings.update", "user", user.id, {});
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}

/** اختيار الوضع (فاتح / غامق / يتبع النظام)، بيتحفظ في كوكي وبيتقرا قبل أول رسم. */
export async function setThemeAction(formData: FormData) {
  const user = await requireUser("/app/settings");
  const theme = String(formData.get("theme") ?? "system");
  const value = (["light", "dark", "system"].includes(theme) ? theme : "system") as "light" | "dark" | "system";
  saveAccountTheme(user.id, value);
  const jar = await cookies();
  jar.set(THEME_COOKIE, value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}

/** القالب والسمة: نظامين منفصلين، بيتحفظوا في كوكي وبيتقراوا قبل أول رسم. */
export async function setAppearanceAction(formData: FormData) {
  const me = await requireUser("/app/settings");
  const { TEMPLATE_COOKIE, PALETTE_COOKIE, normalizeTemplate, normalizePalette, DEFAULT_TEMPLATE, DEFAULT_PALETTE } = await import("@/lib/appearance");
  const { themesAllowed } = await import("@/lib/themes-gate");
  // السمات ميزة خطة: الحفظ نفسه بيترفض لو الخطة الحالية مفيهاش السمات، مش إخفاء أزرار وبس.
  if (!themesAllowed(me)) {
    const jarBlocked = await cookies();
    jarBlocked.set(TEMPLATE_COOKIE, DEFAULT_TEMPLATE, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    jarBlocked.set(PALETTE_COOKIE, DEFAULT_PALETTE, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    redirect("/app/settings?error=" + encodeURIComponent("السمات والقوالب متاحة في الخطط المدفوعة. خطتك الحالية على الشكل الأساسي."));
  }
  const template = normalizeTemplate(String(formData.get("template") ?? ""));
  const palette = normalizePalette(String(formData.get("palette") ?? ""));
  const jar = await cookies();
  jar.set(TEMPLATE_COOKIE, template, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  jar.set(PALETTE_COOKIE, palette, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}

/** بيانات الحساب: الاسم + الصف والنظام (لو الطالب)، بتحقق من الكتالوج المعتمد */
export async function saveProfileAction(formData: FormData) {
  const user = await requireUser("/app/settings");
  // الاسم مش بيتغير من هنا للطالب: تصحيحه من الإدارة وبيتسجل في سجل النشاط.
  const isStudentUser = Boolean(get(`SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'student'`, user.id));
  const name = String(formData.get("full_name") ?? "").trim();
  if (!isStudentUser) {
    if (name.length < 3) redirect("/app/settings?error=" + encodeURIComponent("الاسم لازم 3 حروف على الأقل"));
    if (name.length > 60) redirect("/app/settings?error=" + encodeURIComponent("الاسم طويل جدًا"));
    run(`UPDATE users SET full_name = ? WHERE id = ?`, name, user.id);
  }
  // صلة القرابة لولي الأمر، الجدول كان بيتكتب عند التسجيل ومحدش بيقراه.
  const relation = String(formData.get("relation") ?? "").trim();
  const ALLOWED_RELATIONS = ["ولي أمر", "أب", "أم", "أخ", "أخت", "جد", "جدة", "عم", "خال", "أخرى"];
  if (relation && ALLOWED_RELATIONS.includes(relation)) {
    run(`INSERT INTO parent_profiles (user_id, relation) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET relation = excluded.relation`, user.id, relation);
  }

  const isStudent = Boolean(get(`SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'student'`, user.id));
  if (isStudent) {
    const systemId = String(formData.get("education_system_id") ?? "").trim();
    const gradeId = String(formData.get("grade_level_id") ?? "").trim();
    if (systemId && gradeId) {
      const grade = get<any>(`SELECT id, system_id FROM grade_levels WHERE id = ?`, gradeId);
      if (!grade || grade.system_id !== systemId) {
        redirect("/app/settings?error=" + encodeURIComponent("الصف مش تابع للنظام الدراسي المختار"));
      }
      const year = get<any>(`SELECT id FROM academic_years WHERE system_id = ? AND is_current = 1 LIMIT 1`, systemId);
      run(
        `INSERT INTO student_profiles (user_id, education_system_id, grade_level_id, academic_year_id)
         VALUES (?,?,?,?)
         ON CONFLICT(user_id) DO UPDATE SET education_system_id = excluded.education_system_id,
           grade_level_id = excluded.grade_level_id,
           academic_year_id = COALESCE(excluded.academic_year_id, student_profiles.academic_year_id)`,
        user.id, systemId, gradeId, year?.id ?? null
      );
    } else if (systemId && !gradeId) {
      redirect("/app/settings?error=" + encodeURIComponent("اختار الصف كمان"));
    }
  }
  audit(user.id, "settings.profile", "user", user.id, { name });
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}

const PRIVACY_KEYS = ["show_name", "show_points", "show_progress", "teacher_contact"];

/** الخصوصية: مين يشوف إيه */
export async function savePrivacyAction(formData: FormData) {
  const user = await requireUser("/app/settings");
  for (const k of PRIVACY_KEYS) {
    const v = formData.get(`pv_${k}`) ? "1" : "0";
    run(
      `INSERT INTO user_privacy (user_id, key, value, updated_at) VALUES (?,?,?,?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      user.id, k, v, nowIso()
    );
  }
  audit(user.id, "settings.privacy", "user", user.id, {});
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}

/** إنهاء الجلسة الحالية من الشاشة دي (بيمسح صف الجلسة والكوكي) */
export async function endSessionAction() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) run(`DELETE FROM sessions WHERE token_hash = ?`, sha256(token));
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
