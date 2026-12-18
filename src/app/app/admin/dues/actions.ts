"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { blockTeacher, unblockTeacher, warnTeacher } from "@/lib/dues";
import { audit, notify } from "@/lib/system";

export async function duesAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/dues");
  const teacherId = String(formData.get("teacherId") ?? "");
  const action = String(formData.get("action") ?? "");
  const days = Number(formData.get("days") ?? 0);
  if (action === "warn") {
    warnTeacher(teacherId);
    notify(teacherId, "dues", "تنبيه بمستحقات متأخرة", "عليك مستحقات للمنصة متأخرة. سدّدها عشان حسابك مايتقفلش.", "/app/teacher/wallet");
    audit(user.id, "dues.warn", "user", teacherId, {});
  } else if (action === "block") {
    blockTeacher(teacherId, days > 0 ? days : null);
    notify(teacherId, "dues", "تم إيقاف حسابك مؤقتًا", "عليك مستحقات متأخرة. تواصل مع الدعم بعد السداد.", "/app/teacher/wallet");
    audit(user.id, "dues.block", "user", teacherId, { days });
  } else if (action === "unblock") {
    unblockTeacher(teacherId);
    notify(teacherId, "dues", "تم فك الإيقاف", "حسابك رجع شغال.", "/app/teacher");
    audit(user.id, "dues.unblock", "user", teacherId, {});
  }
  revalidatePath("/app/admin/dues");
  redirect("/app/admin/dues?saved=1");
}
