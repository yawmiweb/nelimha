"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { redeemCode } from "@/lib/center-codes";
import { id, nowIso, run } from "@/lib/db";
import { audit, notify } from "@/lib/system";

const BACK = "/app/student/activate";

export async function activateCodeAction(formData: FormData) {
  const user = await requireRoles(["student"], BACK);
  const res = redeemCode(user.id, String(formData.get("code") ?? ""));
  if (!res.ok) redirect(`${BACK}?error=` + encodeURIComponent(res.error));
  try {
    // أعمدة الإشعارات هي type/link، مش kind/is_read — الاستخدام الغلط كان بيمنع الإشعار بصمت.
    notify(user.id, "success", "اتفعّل كود السنتر", `اتضاف لك كورس «${res.courseTitle}» بكود السنتر. تقدر تبدأ منه دلوقتي.`, "/app/student/courses");
  } catch {}
  audit(user.id, "codes.redeem", "center_codes", res.codeId, { course: res.courseTitle });
  revalidatePath("/app/student/courses");
  redirect(`${BACK}?done=` + encodeURIComponent(res.courseTitle) + `&id=${res.courseId}`);
}
