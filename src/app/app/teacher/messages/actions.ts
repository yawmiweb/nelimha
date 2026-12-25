"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { addLog, clearConnectionCredentials, connectionCredentials, saveConnectionCredentials, testConnection } from "@/lib/whatsapp-store";
import { deliverMessage, outgoingUrl, withFooter } from "@/lib/send-channel";
import { cancelSchedule, createGroup, createSchedule, deleteGroup, teacherSupport, updateGroup } from "@/lib/wa-outreach";
import { activeService, canUse } from "@/lib/wa-service";
import { setResult } from "@/lib/result-flash";

/**
 * الأكشن الوحيد في كارت المستلم: بيسجل إن الرسالة خرجت لده الطالب، وبعدها بيفتح واتساب
 * على نفس الرقم بنص الرسالة كامل (بالسطر بتاع الدعم). الحالة «اتبعت» بعدها بتتقرا من السجل.
 */
export async function openWhatsAppAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const studentId = String(formData.get("studentId") ?? "");
  const phone = String(formData.get("phone") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!studentId || !body) redirect("/app/teacher/messages?error=" + encodeURIComponent("مفيش رسالة تتبعت."));
  if (!activeService(user.id)) {
    redirect("/app/teacher/messages?error=" + encodeURIComponent("الإرسال الخارجي على واتساب أو SMS مش متاح دلوقتي. رسايل المنصة شغالة من غير اشتراك."));
  }
  if (!phone) redirect("/app/teacher/messages?error=" + encodeURIComponent("الطالب ده مفيش رقم واتساب على حسابه."));
  const finalBody = withFooter(body, teacherSupport(user.id));
  addLog(user.id, { studentId, messageId: null, body: finalBody, status: "sent" });
  revalidatePath("/app/teacher/messages");
  redirect(outgoingUrl(phone, finalBody));
}

/** تسجيل رسالة خرجت فعلًا لطالب واحد، الرصيد بينقص واحد لكل رسالة. */
export async function markMessageSentAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const studentId = String(formData.get("studentId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const audience = String(formData.get("audience") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  if (!studentId || !body) redirect("/app/teacher/messages?error=" + encodeURIComponent("مفيش رسالة تتبعت."));
  // الخدمة نفسها هي البوابة: مستوى شغال = يقدر يبعت، وتكلفة الرسالة على حسابه عند ميتا.
  if (!activeService(user.id)) {
    redirect("/app/teacher/messages?error=" + encodeURIComponent("الإرسال الخارجي على واتساب أو SMS مش متاح دلوقتي. رسايل المنصة شغالة من غير اشتراك."));
  }
  const finalBody = withFooter(body, teacherSupport(user.id));
  const sent = await deliverMessage(String(formData.get("phone") ?? ""), finalBody, connectionCredentials(user.id));
  if (!sent.ok) redirect("/app/teacher/messages?error=" + encodeURIComponent(sent.error ?? "الإرسال فشل."));
  addLog(user.id, { studentId, messageId: null, body: finalBody, status: "sent" });
  revalidatePath("/app/teacher/messages");
  const back = new URLSearchParams({ sent: "1", audience });
  if (courseId) back.set("courseId", courseId);
  redirect(`/app/teacher/messages?${back.toString()}`);
}

/** حفظ رسايل مجدولة، بتظهر في الصفحة جاهزة أول ما ميعادها يجي. */
export async function scheduleMessagesAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const audience = String(formData.get("audience") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const sendDate = String(formData.get("sendDate") ?? "").trim();
  const sendHour = String(formData.get("sendHour") ?? "").trim();
  const sendAt = sendDate && sendHour ? `${sendDate}T${sendHour.padStart(2, "0")}:00` : "";
  if (!canUse(user.id, "schedule")) {
    redirect("/app/teacher/messages?error=" + encodeURIComponent("جدولة الرسائل في المستوى المتقدم. رقّي مستواك من صفحة المساحة والرسائل."));
  }
  if (!audience || !body) redirect("/app/teacher/messages?error=" + encodeURIComponent("اختار القايمة واكتب الرسالة الأول."));
  if (!sendAt) redirect("/app/teacher/messages?error=" + encodeURIComponent("حدد وقت الإرسال."));
  const when = new Date(sendAt);
  if (Number.isNaN(when.getTime())) redirect("/app/teacher/messages?error=" + encodeURIComponent("وقت الإرسال مش مفهوم."));
  createSchedule(user.id, audience, courseId || null, body, when.toISOString());
  revalidatePath("/app/teacher/messages");
  redirect("/app/teacher/messages?scheduled=1");
}

export async function cancelScheduleAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const scheduleId = String(formData.get("scheduleId") ?? "");
  if (scheduleId) cancelSchedule(user.id, scheduleId);
  revalidatePath("/app/teacher/messages");
  await setResult(scheduleId ? "الجدولة اتلغت، الرسالة مش هتخرج." : "مفيش جدولة اتلغت.", scheduleId ? "success" : "danger");
  redirect("/app/teacher/messages");
}

/** حفظ رقم واتساب المدرس: اختبار مع ميتا الأول، وبعدين تخزين مشفّر. */
export async function saveWhatsAppNumberAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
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
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const phoneNumberId = String(formData.get("phoneNumberId") ?? "").trim();
  const token = String(formData.get("accessToken") ?? "").trim();
  const test = await testConnection(phoneNumberId, token);
  const msg = test.ok ? `الاتصال شغال${test.name ? `، ${test.name}` : ""}.` : test.error ?? "الاتصال فشل.";
  redirect(`/app/teacher/messages?tab=number&${test.ok ? "tested=1" : "error=" + encodeURIComponent(msg)}`);
}

export async function clearWhatsAppNumberAction() {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  clearConnectionCredentials(user.id);
  revalidatePath("/app/teacher/messages");
  await setResult("الرقم والتوكن اتشالوا من حسابك.");
  redirect("/app/teacher/messages?tab=number");
}

/** إنشاء مجموعة طلاب، مستوى الاحتراف فقط. */
export async function createGroupAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  if (!canUse(user.id, "groups")) {
    redirect("/app/teacher/messages?error=" + encodeURIComponent("المجموعات في مستوى الاحتراف. رقّي مستواك من صفحة المساحة والرسائل."));
  }
  const name = String(formData.get("groupName") ?? "").trim();
  const groupId = String(formData.get("groupId") ?? "");
  const students = formData.getAll("students").map(String);
  // نفس الفورم بيعدّل مجموعة موجودة لو جاله معرّفها.
  const res = groupId ? updateGroup(user.id, groupId, name, students) : createGroup(user.id, name, students);
  revalidatePath("/app/teacher/messages");
  if (!res.ok) redirect("/app/teacher/messages?error=" + encodeURIComponent(res.error));
  redirect(`/app/teacher/messages?groupName=${encodeURIComponent(name)}`);
}

export async function deleteGroupAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const groupId = String(formData.get("groupId") ?? "");
  if (groupId) deleteGroup(user.id, groupId);
  revalidatePath("/app/teacher/messages");
  await setResult(groupId ? "المجموعة اتشالت، والطلاب نفسهم مالهمش حاجة اتغيرت." : "مفيش مجموعة اتشالت.", groupId ? "success" : "danger");
  redirect("/app/teacher/messages");
}
