"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import {
  saveConnection, setConnectionStatus, upsertTemplate, toggleTemplate, deleteTemplate,
  upsertAutomation, toggleAutomation, deleteAutomation, setKillSwitch, addLog, getConnection,
} from "@/lib/whatsapp-store";
import { renderMessage } from "@/lib/whatsapp";
import { passcodeRisk, recordWhatsAppSent, sendInApp } from "@/lib/wa-sender";
import { setOptin } from "@/lib/whatsapp-store";
import { all } from "@/lib/db";

function ownerKind(user: any): "admin" | "academy" | "teacher" | null {
  const roles = user.roles.map((r: any) => r.role);
  if (roles.includes("admin")) return "admin";
  if (roles.includes("academy")) return "academy";
  if (roles.includes("teacher")) return "teacher";
  return null;
}

function pathFor(kind: string) {
  return `/app/${kind}/whatsapp`;
}

export async function saveConnectionAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const phone = String(formData.get("phone") ?? "").trim();
  if (phone.replace(/\D/g, "").length < 8) return;
  saveConnection(user.id, kind, phone);
  revalidatePath(pathFor(kind));
}

export async function setConnectionStatusAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const status = String(formData.get("status") ?? "");
  if (!["connected", "pending", "disconnected"].includes(status)) return;
  setConnectionStatus(user.id, status);
  revalidatePath(pathFor(kind));
}

export async function saveTemplateAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title || !body) return;
  if (passcodeRisk(body)) return; // ممنوع أي كود أو باسورد في رسالة حرة
  upsertTemplate(user.id, {
    id: String(formData.get("id") ?? "") || undefined,
    title, body,
    audience: String(formData.get("audience") ?? "student"),
    key: String(formData.get("key") ?? "") || undefined,
  });
  revalidatePath(pathFor(kind));
}

export async function toggleTemplateAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const tid = String(formData.get("id") ?? "");
  if (tid) toggleTemplate(user.id, tid);
  revalidatePath(pathFor(kind));
}

export async function deleteTemplateAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const tid = String(formData.get("id") ?? "");
  if (tid) deleteTemplate(user.id, tid);
  revalidatePath(pathFor(kind));
}

export async function saveAutomationAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const triggerKey = String(formData.get("trigger_key") ?? "");
  const messageId = String(formData.get("message_id") ?? "");
  if (!triggerKey || !messageId) return;
  upsertAutomation(user.id, {
    triggerKey,
    timing: String(formData.get("timing") ?? "").trim(),
    recipient: String(formData.get("recipient") ?? "student"),
    messageId,
    courseId: String(formData.get("course_id") ?? "") || null,
    audienceFilter: String(formData.get("audience_filter") ?? "") || null,
  });
  revalidatePath(pathFor(kind));
}

export async function toggleAutomationAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const aid = String(formData.get("id") ?? "");
  if (aid) toggleAutomation(user.id, aid);
  revalidatePath(pathFor(kind));
}

export async function deleteAutomationAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const aid = String(formData.get("id") ?? "");
  if (aid) deleteAutomation(user.id, aid);
  revalidatePath(pathFor(kind));
}

export async function killSwitchAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (kind !== "admin") return;
  setKillSwitch(String(formData.get("on") ?? "0") === "1");
  revalidatePath("/app/admin/whatsapp");
}

/* تسجيل إن الرسالة خرجت فعلًا من واتساب صاحب الحساب بضغطة منه.
   مش بنسجّل "sent" من غير ما المستخدم يقول إنه بعت. */
export async function markSentAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const studentId = String(formData.get("student_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const templateId = String(formData.get("template_id") ?? "") || null;
  const valuesRaw = String(formData.get("values") ?? "{}");
  let values: Record<string, string> = {};
  try { values = JSON.parse(valuesRaw); } catch { values = {}; }
  if (!studentId || !body) return;
  const { canSend, consumeCredit } = await import("@/lib/credits");
  const gate = canSend(user.id, "whatsapp");
  if (!gate.ok) {
    revalidatePath(pathFor(kind));
    return;
  }
  addLog(user.id, {
    studentId, messageId: templateId,
    body: renderMessage(body, values), status: "sent",
  });
  consumeCredit(user.id, "whatsapp");
  revalidatePath(pathFor(kind));
}

/* طلاب صاحب الحساب — عشان الإرسال بضغطة يبقى لطالب حقيقي مش رقم مخترع */
export async function studentsForOwner(ownerId: string, kind: string) {
  if (kind === "admin") {
    return all<any>(`SELECT u.id, u.full_name, u.phone FROM users u
      JOIN user_roles r ON r.user_id = u.id AND r.role = 'student'
      ORDER BY u.full_name LIMIT 200`);
  }
  return all<any>(`SELECT DISTINCT u.id, u.full_name, u.phone FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    JOIN users u ON u.id = e.student_user_id
    WHERE ${kind === "academy" ? "c.academy_user_id" : "c.teacher_user_id"} = ?
    ORDER BY u.full_name LIMIT 200`, ownerId);
}

export async function connectionFor(ownerId: string) {
  return getConnection(ownerId);
}

export async function queueSentAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const studentId = String(formData.get("student_id") ?? "");
  const templateId = String(formData.get("template_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!studentId || !body) return;
  recordWhatsAppSent(user.id, { studentId, templateId, body });
  revalidatePath(pathFor(kind));
}

export async function queueInAppAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return;
  const studentId = String(formData.get("student_id") ?? "");
  const templateId = String(formData.get("template_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const title = String(formData.get("title") ?? "رسالة من مدرسك").trim();
  if (!studentId || !body) return;
  sendInApp(user.id, { studentId, templateId, body, title });
  revalidatePath(pathFor(kind));
}

export async function setOptinAction(formData: FormData) {
  const user = await requireUser("/app");
  const on = String(formData.get("on") ?? "0") === "1";
  if (!user.phone) return;
  setOptin(user.phone, on, user.id);
  revalidatePath("/app/student/settings");
  revalidatePath("/app/settings");
}
