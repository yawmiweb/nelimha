"use server";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { get, nowIso, run, tx } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { generatePassword } from "@/lib/password-reset";
import { audit, notify } from "@/lib/system";

export type SetPasswordState = { password?: string; error?: string };

/**
 * الإدارة بتعيّن كلمة مرور جديدة لحساب طلب استعادة.
 * كلمة المرور بتتولد على السيرفر، بتتخزن كـ hash بس، وبتترجع للواجهة مرة واحدة.
 * الجلسات القديمة بتتقفل، وصاحب الحساب بيوصله إشعار يغيّرها بعد الدخول.
 */
export async function adminSetPasswordAction(_prev: SetPasswordState, formData: FormData): Promise<SetPasswordState> {
  const admin = await requireAdminArea("/app/admin/password-resets", ["admin"]);
  const requestId = String(formData.get("requestId") ?? "");
  const req = get<any>(`SELECT * FROM password_reset_requests WHERE id = ?`, requestId);
  if (!req) return { error: "الطلب غير موجود." };
  if (req.status !== "open") return { error: "الطلب ده اتعالج خلاص." };
  const user = get<any>(`SELECT id, full_name FROM users WHERE id = ?`, req.user_id);
  if (!user) return { error: "الحساب مش موجود." };

  const password = generatePassword();
  tx(() => {
    run(`UPDATE users SET password_hash = ? WHERE id = ?`, hashPassword(password), user.id);
    run(`DELETE FROM sessions WHERE user_id = ?`, user.id);
    run(
      `UPDATE password_reset_requests SET status = 'handled', handled_by = ?, handled_at = ? WHERE id = ?`,
      admin.id, nowIso(), requestId
    );
    notify(user.id, "password_reset", "كلمة مرور جديدة لحسابك",
      "فريق الدعم عمل لك كلمة مرور جديدة. ادخل بيها وغيّرها من صفحة حسابك.", "/login");
    audit(admin.id, "auth.password_reset_set", "user", user.id, { requestId });
  });
  revalidatePath("/app/admin/password-resets");
  return { password };
}
