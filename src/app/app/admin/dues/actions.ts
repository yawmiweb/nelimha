"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { blockTeacher, canBlock, unblockTeacher, warnTeacher } from "@/lib/dues";
import { audit, notify } from "@/lib/system";

export async function duesAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/dues", ["admin"]);
  const teacherId = String(formData.get("teacherId") ?? "");
  const action = String(formData.get("action") ?? "");
  const days = Number(formData.get("days") ?? 0);
  const reason = String(formData.get("reason") ?? "").trim();
  const force = formData.get("force") === "1";
  if (action === "warn") {
    const check = warnTeacher(teacherId);
    if (!check.ok) redirect("/app/admin/dues?error=" + encodeURIComponent(check.reason ?? "التحذير مش مسموح دلوقتي"));
    notify(teacherId, "dues", "تنبيه بمستحقات متأخرة", "عليك مستحقات للمنصة متأخرة. سدّدها عشان حسابك مايتقفلش.", "/app/teacher/wallet");
    audit(user.id, "dues.warn", "user", teacherId, {});
  } else if (action === "block") {
    const check = canBlock(teacherId);
    // الحظر المبكر مسموح بس بتأكيد صريح + سبب مكتوب، وبيتسجل في التدقيق.
    if (!check.ok && !(force && reason)) {
      redirect("/app/admin/dues?error=" + encodeURIComponent((check.reason ?? "الحظر مش مسموح") + " — لو لازم تحظر بدري اكتب السبب وحدد «حظر مبكر»"));
    }
    blockTeacher(teacherId, days > 0 ? days : null);
    notify(teacherId, "dues", "تم إيقاف حسابك مؤقتًا", "عليك مستحقات متأخرة. تواصل مع الدعم بعد السداد.", "/app/teacher/wallet");
    audit(user.id, check.ok ? "dues.block" : "dues.block_early", "user", teacherId, { days, reason: check.ok ? "" : reason, forced: !check.ok });
  } else if (action === "unblock") {
    unblockTeacher(teacherId);
    notify(teacherId, "dues", "تم فك الإيقاف", "حسابك رجع شغال.", "/app/teacher");
    audit(user.id, "dues.unblock", "user", teacherId, {});
  }
  revalidatePath("/app/admin/dues");
  redirect("/app/admin/dues?saved=1");
}
