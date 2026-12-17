"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { run } from "@/lib/db";
import { audit } from "@/lib/system";
import { cookies } from "next/headers";

const TYPES = ["result", "order", "ticket", "appeal", "reminder"];

export async function saveMyPrefsAction(formData: FormData) {
  const user = await requireUser("/app/settings");
  for (const t of TYPES) {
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

/** اختيار الوضع (فاتح / غامق / يتبع النظام) — بيتحفظ في كوكي وبيتقرا قبل أول رسم. */
export async function setThemeAction(formData: FormData) {
  const theme = String(formData.get("theme") ?? "system");
  const value = ["light", "dark", "system"].includes(theme) ? theme : "system";
  const jar = await cookies();
  jar.set("nelimha_theme", value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}
