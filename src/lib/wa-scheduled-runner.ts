/**
 * تشغيل الرسايل المجدولة في الخلفية.
 *
 * بينده عليه نفس المجدول الخارجي المجاني اللي بيشغّل /api/cron/release-tick
 * (محمي بسيكرت في الهيدر)، فالمدرس مش محتاج يفتح صفحة الرسايل عشان رسالته تخرج.
 *
 * الإرسال الفعلي على مرحلتين:
 * - مدرس رابط رقمه على ميتا: الرسالة بتتبعت من السيرفر عن طريق نفس دالة الإرسال.
 * - مدرس من غير رقم مربوط: مفيش أي طريقة تانية تبعت باسمه، فالسطر بيفضل مستني
 *   وبيوصل للمدرس إشعار مرة واحدة إن رسالته جاهزة للإرسال — مفيش وعد كاذب.
 */
import { all, get, nowIso, run } from "./db";
import { notify } from "./system";
import { audienceFor, renderFor, teacherSupport } from "./wa-outreach";
import { connectionCredentials, killSwitchOn, addLog } from "./whatsapp-store";
import { deliverMessage, sendMode } from "./send-channel";
import { canSend, consumeCredit } from "./credits";
import { formatTime } from "./format";

export type ScheduledRunResult = { due: number; sent: number; waiting: number; failed: number; skipped: number; claimed_lost?: number };

/** مفتاح حجز السطر: تينكين متزامنين على نفس الصف — واحد بس بيكسب. */
const CLAIM_TIMEOUT_MS = 10 * 60 * 1000;

type Sender = typeof deliverMessage;

/**
 * exactly-once: السطر بيتحجز بحجز ذري (UPDATE … WHERE status='pending') قبل أي إرسال،
 * وكل مستلم بيتفحص في سجل الإرسال قبل ما يتبعت له تاني، والـopt-out بيتفحص
 * وقت الإرسال نفسه مش وقت الجدولة.
 */
export async function runScheduledMessages(nowMs = Date.now(), sender: Sender = deliverMessage): Promise<ScheduledRunResult> {
  const out: ScheduledRunResult = { due: 0, sent: 0, waiting: 0, failed: 0, skipped: 0, claimed_lost: 0 };
  const nowIsoStr = new Date(nowMs).toISOString();
  // صفوف اتعلقت في «sending» (السيرفر وقع في النص) بترجع مستنية بعد المهلة.
  const staleBefore = new Date(nowMs - CLAIM_TIMEOUT_MS).toISOString();
  try {
    run(`UPDATE wa_scheduled SET status = 'pending', claimed_at = NULL WHERE status = 'sending' AND (claimed_at IS NULL OR claimed_at < ?)`, staleBefore);
  } catch {}
  let rows: any[] = [];
  try {
    rows = all<any>(
      `SELECT * FROM wa_scheduled WHERE status = 'pending' AND send_at <= ? ORDER BY send_at LIMIT 25`, nowIsoStr
    );
  } catch {
    return out;
  }
  if (!rows.length) return out;
  // مفتاح الإيقاف العام بيوقف كل حاجة — الرسايل تفضل مستنية، مفيش إرسال ولا إشعار.
  if (killSwitchOn()) { out.skipped = rows.length; return out; }

  for (const row of rows) {
    out.due++;
    // الحجز الذري: لو تينك تاني سبقنا، عدد الصفوف المتأثرة = 0 وهنسيب السطر له.
    const claim = run(`UPDATE wa_scheduled SET status = 'sending', claimed_at = ? WHERE id = ? AND status = 'pending'`, nowIsoStr, row.id);
    if (!claim || !claim.changes) { out.claimed_lost = (out.claimed_lost ?? 0) + 1; continue; }
    const teacherId = String(row.teacher_user_id);
    const creds = connectionCredentials(teacherId);
    const recipients = audienceFor(teacherId, String(row.audience), row.course_id ? String(row.course_id) : null);
    if (!recipients.length) {
      run(`UPDATE wa_scheduled SET status = 'empty' WHERE id = ?`, row.id);
      out.skipped++;
      continue;
    }
    // مفيش رقم مربوط: السطر بيفضل مستني، والمدرس بياخد إشعار مرة واحدة بس.
    if (sendMode(creds) === "manual") {
      // السطر بيرجع «مستني» مش «sending» عشان يفضل ظاهر للمدرس.
      run(`UPDATE wa_scheduled SET status = 'pending', claimed_at = NULL WHERE id = ?`, row.id);
      if (!row.notified_at) {
        notify(
          teacherId, "system", "رسالتك المجدولة جاهزة للإرسال",
          `«${String(row.body).slice(0, 60)}» مستنية من ${formatTime(String(row.send_at))}. رقمك مش مربوط بميتا، فافتح صفحة الرسايل وابعتها.`,
          "/app/teacher/messages?tab=scheduled"
        );
        run(`UPDATE wa_scheduled SET notified_at = ? WHERE id = ?`, nowIso(), row.id);
      }
      out.waiting++;
      continue;
    }
    // رصيد الرسايل: نفس شرط الإرسال اليدوي — مفيش رصيد شغال = مفيش إرسال، والسطر يفضل مستني.
    const gate = canSend(teacherId, "whatsapp");
    if (!gate.ok) {
      run(`UPDATE wa_scheduled SET status = 'pending', claimed_at = NULL WHERE id = ?`, row.id);
      if (!row.notified_at) {
        notify(teacherId, "system", "رسالتك المجدولة مستنية رصيد",
          `${gate.error ?? ""} الرسالة «${String(row.body).slice(0, 60)}» هتخرج أول ما الرصيد يرجع.`,
          "/app/teacher/messages?tab=scheduled");
        run(`UPDATE wa_scheduled SET notified_at = ? WHERE id = ?`, nowIso(), row.id);
      }
      out.waiting++;
      continue;
    }
    const support = teacherSupport(teacherId);
    let sent = 0;
    let failed = 0;
    let creditStop = false;
    for (const r of recipients) {
      // رصيد كل مستلم على حدة: الرصيد ممكن يخلص في نص القايمة.
      if (!canSend(teacherId, "whatsapp").ok) { creditStop = true; break; }
      // opt-out وقت الإرسال: الطالب اللي رفض بعد الجدولة بيتخطى هنا.
      const opt = get<any>(`SELECT opted_out_at FROM wa_optins WHERE phone = ?`, r.phone);
      if (opt?.opted_out_at) { out.skipped++; continue; }
      // idempotency: لو الرسالة دي اتبعتت له قبل كده (تينك تاني أو إعادة محاولة)، منبعتهاش تاني.
      const already = get<any>(`SELECT id FROM wa_log WHERE message_id = ? AND student_user_id = ? AND status = 'sent' LIMIT 1`, row.id, r.userId);
      if (already) { out.skipped++; continue; }
      const body = renderFor(String(row.body), r.name ?? "طالبك", r.courseTitle ?? "", support);
      const res = await sender(r.phone, body, creds);
      // الخصم بعد إرسال ناجح بس — والسطر اللي اتبعت خلاص مابيتخصمش تاني (شوف فحص التكرار فوق).
      if (res.ok) consumeCredit(teacherId, "whatsapp");
      addLog(teacherId, {
        studentId: r.userId, messageId: row.id, body,
        status: res.ok ? "sent" : "failed", error: res.ok ? null : res.error ?? null,
      });
      if (res.ok) sent++; else failed++;
    }
    // الرصيد خلص في النص: السطر بيرجع للطابور، واللي اتبعت خلاص بيتخطى بالـidempotency.
    if (creditStop) {
      run(`UPDATE wa_scheduled SET status = 'pending', claimed_at = NULL, sent_count = ?, failed_count = ? WHERE id = ?`,
        sent, failed, row.id);
      out.sent += sent;
      out.failed += failed;
      out.waiting++;
      continue;
    }
    // السطر بيتقفل لو خرج لكله أو فشل لكله؛ الفشل الجزئي بيتسجل ويفضل مقفول برضه
    // عشان مايتكررش كل 10 دقايق على نفس الطلاب.
    run(`UPDATE wa_scheduled SET status = ?, sent_at = ?, sent_count = ?, failed_count = ? WHERE id = ?`,
      sent > 0 ? "sent" : "failed", nowIso(), sent, failed, row.id);
    out.sent += sent;
    out.failed += failed;
  }
  return out;
}
