/**
 * قائمة الإرسال: بتحدد مين المفروض توصله رسالة النهاردة، وبتفضّل واتساب،
 * ولو الطالب مش موافق على واتساب (أو الرسائل موقوفة) بتحوّلها إشعار جوه التطبيق.
 * الإرسال نفسه بيفضل بضغطة من صاحب الحساب، والمنصة بتسجله.
 */
import { all, get, run, id, nowIso } from "@/lib/db";
import { renderMessage, passcodeRisk } from "@/lib/whatsapp";
import { killSwitchOn, optinFor, addLog } from "@/lib/whatsapp-store";
export { passcodeRisk };

export interface QueueItem {
  key: string;
  automationId: string;
  templateId: string;
  templateTitle: string;
  triggerKey: string;
  timing: string | null;
  studentId: string;
  studentName: string;
  phone: string;
  body: string;
  channel: "whatsapp" | "inapp";
  reason: string;
  paced: boolean;
}

const CAIRO_OFFSET_MIN = 120; // مصر UTC+2 بدون توقيت صيفي
export function cairoHour(d = new Date()): number {
  return (d.getUTCHours() + 2) % 24;
}
export function isQuietHours(d = new Date()): boolean {
  const h = cairoHour(d);
  return h >= 21 || h < 8;
}

export const PACE_PER_RUN = 20;

function ownerStudents(ownerId: string, kind: string) {
  if (kind === "admin") {
    return all<any>(`SELECT u.id, u.full_name, u.phone FROM users u
      JOIN user_roles r ON r.user_id = u.id AND r.role = 'student' ORDER BY u.full_name LIMIT 500`);
  }
  return all<any>(`SELECT DISTINCT u.id, u.full_name, u.phone FROM enrollments e
    JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.student_user_id
    WHERE ${kind === "academy" ? "c.academy_user_id" : "c.teacher_user_id"} = ?
    ORDER BY u.full_name LIMIT 500`, ownerId);
}

export function buildQueue(ownerId: string, kind: string): QueueItem[] {
  const killed = killSwitchOn();
  const quiet = isQuietHours();
  const automations = all<any>(
    `SELECT a.*, m.title AS template_title, m.body AS template_body, m.is_on AS template_on
     FROM wa_automations a JOIN wa_messages m ON m.id = a.message_id
     WHERE a.owner_user_id = ? AND a.is_on = 1 AND m.is_on = 1`, ownerId);
  if (!automations.length) return [];
  const students = ownerStudents(ownerId, kind);
  const ownerName = get<any>(`SELECT full_name FROM users WHERE id = ?`, ownerId)?.full_name ?? null;
  const out: QueueItem[] = [];
  for (const a of automations) {
    if (passcodeRisk(a.template_body)) continue;
    const enrolled = a.course_id
      ? all<any>(`SELECT student_user_id AS id FROM enrollments WHERE course_id = ?`, a.course_id).map((r) => r.id)
      : null;
    for (const s of students) {
      if (enrolled && !enrolled.includes(s.id)) continue;
      const recent = get<any>(
        `SELECT id FROM wa_log WHERE owner_user_id = ? AND student_user_id = ? AND message_id = ?
         AND sent_at > ? LIMIT 1`,
        ownerId, s.id, a.message_id, new Date(Date.now() - 7 * 864e5).toISOString());
      if (recent) continue;
      const course = a.course_id ? get<any>(`SELECT title FROM courses WHERE id = ?`, a.course_id) : null;
      const body = renderMessage(a.template_body, {
        student_name: String(s.full_name ?? "").split(" ")[0],
        course_name: course?.title ?? null,
        teacher_name: ownerName,
        platform_name: "نِلِمّها",
      });
      const opt = s.phone ? optinFor(s.phone) : null;
      const optedOut = !!opt?.opted_out_at;
      const channel: "whatsapp" | "inapp" = killed || !s.phone || optedOut ? "inapp" : "whatsapp";
      out.push({
        key: `${a.id}:${s.id}`,
        automationId: a.id,
        templateId: a.message_id,
        templateTitle: a.template_title,
        triggerKey: a.trigger_key,
        timing: a.timing,
        studentId: s.id,
        studentName: s.full_name,
        phone: s.phone ?? "",
        body,
        channel,
        reason: killed ? "الرسائل موقوفة من الإدارة" : optedOut ? "الطالب طالب إيقاف واتساب" : !s.phone ? "مفيش رقم" : "",
        paced: quiet,
      });
      if (out.length >= PACE_PER_RUN) return out;
    }
  }
  return out;
}

/** تسجيل إن صاحب الحساب بعت الرسالة فعلًا من واتسابه */
export function recordWhatsAppSent(ownerId: string, item: { studentId: string; templateId: string; body: string }) {
  if (passcodeRisk(item.body)) return { ok: false, error: "الرسالة فيها كود أو باسورد — مش مسموح تتبعت." };
  // رصيد الواتساب: مفيش إرسال بعد انتهاء الصلاحية أو خلوص الرصيد.
  const { canSend, consumeCredit } = require("./credits") as typeof import("./credits");
  const gate = canSend(ownerId, "whatsapp");
  if (!gate.ok) return { ok: false, error: gate.error };
  addLog(ownerId, { studentId: item.studentId, messageId: item.templateId, body: item.body, status: "sent" });
  consumeCredit(ownerId, "whatsapp");
  return { ok: true };
}

/** بديل واتساب: إشعار جوه التطبيق */
export function sendInApp(ownerId: string, item: { studentId: string; templateId: string; body: string; title: string }) {
  if (passcodeRisk(item.body)) return { ok: false, error: "الرسالة فيها كود أو باسورد — مش مسموح تتبعت." };
  run(`INSERT INTO notifications (id, user_id, type, title, body, link, read_at, created_at)
       VALUES (?,?,?,?,?,?,NULL,?)`,
    id("ntf"), item.studentId, "reminder", item.title, item.body, "/app", nowIso());
  addLog(ownerId, { studentId: item.studentId, messageId: item.templateId, body: item.body, status: "in_app" });
  return { ok: true };
}

export function queueCounts(ownerId: string, kind: string) {
  const q = buildQueue(ownerId, kind);
  return {
    total: q.length,
    whatsapp: q.filter((i) => i.channel === "whatsapp").length,
    inapp: q.filter((i) => i.channel === "inapp").length,
    quiet: isQuietHours(),
    killed: killSwitchOn(),
  };
}
