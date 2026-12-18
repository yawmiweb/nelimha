"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { canSend, consumeCredit } from "@/lib/credits";
import { addLog } from "@/lib/whatsapp-store";
import { deliverMessage, withFooter } from "@/lib/send-channel";
import { teacherSupport } from "@/lib/wa-outreach";

/** تسجيل رسالة خرجت فعلًا لطالب واحد — الرصيد بينقص واحد لكل رسالة. */
export async function markMessageSentAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  const studentId = String(formData.get("studentId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const audience = String(formData.get("audience") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  if (!studentId || !body) redirect("/app/teacher/messages?error=" + encodeURIComponent("مفيش رسالة تتبعت."));
  const gate = canSend(user.id, "whatsapp");
  if (!gate.ok) redirect("/app/teacher/messages?error=" + encodeURIComponent(gate.error ?? "الرصيد خلص."));
  const finalBody = withFooter(body, teacherSupport(user.id));
  const sent = await deliverMessage(String(formData.get("phone") ?? ""), finalBody);
  if (!sent.ok) redirect("/app/teacher/messages?error=" + encodeURIComponent(sent.error ?? "الإرسال فشل."));
  addLog(user.id, { studentId, messageId: null, body: finalBody, status: "sent" });
  consumeCredit(user.id, "whatsapp");
  revalidatePath("/app/teacher/messages");
  const back = new URLSearchParams({ sent: "1", audience });
  if (courseId) back.set("courseId", courseId);
  redirect(`/app/teacher/messages?${back.toString()}`);
}
