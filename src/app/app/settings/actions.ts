"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { run, nowIso } from "@/lib/db";
import { audit } from "@/lib/system";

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
  if (email) run(`UPDATE users SET email = ?, updated_at = ? WHERE id = ?`, email, nowIso(), user.id);
  audit(user.id, "settings.update", "user", user.id, {});
  revalidatePath("/app/settings");
  redirect("/app/settings?saved=1");
}
