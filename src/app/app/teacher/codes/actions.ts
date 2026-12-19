"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { audit } from "@/lib/system";
import { generateCodes, setCodeActive } from "@/lib/center-codes";
import { getCourseRow } from "@/lib/access";

const BACK = "/app/teacher/codes";

export async function generateCodesAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const courseId = String(formData.get("courseId") ?? "");
  const course = getCourseRow(courseId);
  if (!course || course.teacher_user_id !== user.id) redirect(`${BACK}?error=` + encodeURIComponent("اختار كورس من كورساتك."));
  const count = Number(formData.get("count") ?? 1);
  const seats = Number(formData.get("seats") ?? 1);
  const days = Number(formData.get("days") ?? 0);
  const expiresAt = days > 0 ? new Date(Date.now() + days * 864e5).toISOString() : null;
  const made = generateCodes({ teacherUserId: user.id, courseId, count, seats, expiresAt, note: String(formData.get("note") ?? "") || null });
  audit(user.actorId, "codes.generate", "center_codes", courseId, { count: made.length, seats });
  revalidatePath(BACK);
  redirect(`${BACK}?made=${made.length}`);
}

export async function toggleCodeAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const codeId = String(formData.get("codeId") ?? "");
  const active = String(formData.get("active") ?? "") === "1";
  setCodeActive(user.id, codeId, active);
  audit(user.actorId, "codes.toggle", "center_codes", codeId, { active });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}
