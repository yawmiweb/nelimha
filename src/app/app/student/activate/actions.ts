"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { redeemCode } from "@/lib/center-codes";
import { id, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";

const BACK = "/app/student/activate";

export async function activateCodeAction(formData: FormData) {
  const user = await requireRoles(["student"], BACK);
  const res = redeemCode(user.id, String(formData.get("code") ?? ""));
  if (!res.ok) redirect(`${BACK}?error=` + encodeURIComponent(res.error));
  try {
    run(`INSERT INTO notifications (id, user_id, title, body, kind, is_read, created_at) VALUES (?,?,?,?,?,0,?)`,
      id("ntf"), user.id, "اتفعّل كود السنتر", `اتضاف لك كورس «${res.courseTitle}» بكود السنتر. تقدر تبدأ منه دلوقتي.`, "success", nowIso());
  } catch {}
  audit(user.id, "codes.redeem", "center_codes", res.codeId, { course: res.courseTitle });
  revalidatePath("/app/student/courses");
  redirect(`${BACK}?done=` + encodeURIComponent(res.courseTitle) + `&id=${res.courseId}`);
}
