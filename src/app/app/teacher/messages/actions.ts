"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { canSend, consumeCredit } from "@/lib/credits";
import { addLog, clearConnectionCredentials, connectionCredentials, saveConnectionCredentials, testConnection } from "@/lib/whatsapp-store";
import { deliverMessage, withFooter } from "@/lib/send-channel";
import { cancelSchedule, createSchedule, teacherSupport } from "@/lib/wa-outreach";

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
  const sent = await deliverMessage(String(formData.get("phone") ?? ""), finalBody, connectionCredentials(user.id));
  if (!sent.ok) redirect("/app/teacher/messages?error=" + encodeURIComponent(sent.error ?? "الإرسال فشل."));
  addLog(user.id, { studentId, messageId: null, body: finalBody, status: "sent" });
  consumeCredit(user.id, "whatsapp");
  revalidatePath("/app/teacher/messages");
  const back = new URLSearchParams({ sent: "1", audience });
  if (courseId) back.set("courseId", courseId);
  redirect(`/app/teacher/messages?${back.toString()}`);
}

/** حفظ رسايل مجدولة — بتظهر في الصفحة جاهزة أول ما ميعادها يجي. */
export async function scheduleMessagesAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  const audience = String(formData.get("audience") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const sendDate = String(formData.get("sendDate") ?? "").trim();
  const sendHour = String(formData.get("sendHour") ?? "").trim();
  const sendAt = sendDate && sendHour ? `${sendDate}T${sendHour.padStart(2, "0")}:00` : "";
  if (!audience || !body) redirect("/app/teacher/messages?error=" + encodeURIComponent("اختار القايمة واكتب الرسالة الأول."));
  if (!sendAt) redirect("/app/teacher/messages?error=" + encodeURIComponent("حدد وقت الإرسال."));
  const when = new Date(sendAt);
  if (Number.isNaN(when.getTime())) redirect("/app/teacher/messages?error=" + encodeURIComponent("وقت الإرسال مش مفهوم."));
  createSchedule(user.id, audience, courseId || null, body, when.toISOString());
  revalidatePath("/app/teacher/messages");
  redirect("/app/teacher/messages?scheduled=1");
}

export async function cancelScheduleAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  const scheduleId = String(formData.get("scheduleId") ?? "");
  if (scheduleId) cancelSchedule(user.id, scheduleId);
  revalidatePath("/app/teacher/messages");
  redirect("/app/teacher/messages");
}

/** حفظ رقم واتساب المدرس: اختبار مع ميتا الأول، وبعدين تخزين مشفّر. */
export async function saveWhatsAppNumberAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  const phoneNumberId = String(formData.get("phoneNumberId") ?? "").trim();
  const token = String(formData.get("accessToken") ?? "").trim();
  if (!phoneNumberId || !token) {
    redirect("/app/teacher/messages?tab=number&error=" + encodeURIComponent("اكتب رقم الهاتف والتوكن الأول."));
  }
  const test = await testConnection(phoneNumberId, token);
  if (!test.ok) redirect("/app/teacher/messages?tab=number&error=" + encodeURIComponent(test.error ?? "الاتصال فشل."));
  saveConnectionCredentials(user.id, "teacher", phoneNumberId, token);
  revalidatePath("/app/teacher/messages");
  redirect("/app/teacher/messages?tab=number&saved=1");
}

/** اختبار الاتصال من غير حفظ. */
export async function testWhatsAppNumberAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  const phoneNumberId = String(formData.get("phoneNumberId") ?? "").trim();
  const token = String(formData.get("accessToken") ?? "").trim();
  const test = await testConnection(phoneNumberId, token);
  const msg = test.ok ? `الاتصال شغال${test.name ? ` — ${test.name}` : ""}.` : test.error ?? "الاتصال فشل.";
  redirect(`/app/teacher/messages?tab=number&${test.ok ? "tested=1" : "error=" + encodeURIComponent(msg)}`);
}

export async function clearWhatsAppNumberAction() {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  clearConnectionCredentials(user.id);
  revalidatePath("/app/teacher/messages");
  redirect("/app/teacher/messages?tab=number");
}
