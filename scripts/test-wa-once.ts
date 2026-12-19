/**
 * اختبار مسار الرسايل المجدولة: إرسال مرة واحدة بالظبط + احترام الرفض وقت الإرسال.
 *
 * بيشتغل على نسخة من قاعدة التطوير (مش على قاعدة حقيقية):
 *   cp data/nelimha.db /tmp/wa-test.db
 *   DATABASE_PATH=/tmp/wa-test.db npx tsx scripts/test-wa-once.ts
 *
 * الإرسال نفسه بيتستبدل بدالة وهمية (مفيش أي نداء لميتا)، والسكربت بيطبع
 * نتيجة كل حالة وبيرجع بكود فشل لو أي تأكيد وقع.
 */
import { run, get, all, id } from "../src/lib/db";
import { saveConnectionCredentials } from "../src/lib/whatsapp-store";
import { runScheduledMessages } from "../src/lib/wa-scheduled-runner";
import { audienceFor } from "../src/lib/wa-outreach";
import { grantCredits, creditsSummary } from "../src/lib/credits";
import type { deliverMessage } from "../src/lib/send-channel";

const TEACHER = "usr_teacher";
const COURSE = "crs_math3";
let failed = 0;

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
}

function resetCredits(units: number | null) {
  run(`DELETE FROM message_credits WHERE teacher_user_id = ?`, TEACHER);
  if (units !== null) grantCredits({ teacherUserId: TEACHER, channel: "whatsapp", units, validityDays: 30 });
}

const used = () => Number(creditsSummary(TEACHER, "whatsapp")?.used ?? 0);

function reset() {
  resetCredits(50);
  run(`DELETE FROM wa_scheduled WHERE teacher_user_id = ?`, TEACHER);
  run(`DELETE FROM wa_log WHERE owner_user_id = ?`, TEACHER);
  run(`DELETE FROM wa_optins WHERE phone IN ('01000000001','01000000002','01000000003')`);
  run(`DELETE FROM wa_connections WHERE owner_user_id = ?`, TEACHER);
}

function optInAll() {
  for (const p of ["01000000001", "01000000002", "01000000003"]) {
    run(`INSERT INTO wa_optins (phone, user_id, source, opted_in_at, opted_out_at) VALUES (?,?,?,?,NULL)`, p, null, "test", new Date().toISOString());
  }
}

function schedule(body = "رسالة اختبار"): string {
  const sid = id("wsc");
  run(`INSERT INTO wa_scheduled (id, teacher_user_id, audience, course_id, body, send_at, status, created_at)
       VALUES (?,?,?,?,?,?,'pending',?)`,
    sid, TEACHER, "all", COURSE, body, new Date(Date.now() - 60_000).toISOString(), new Date().toISOString());
  return sid;
}

const logCount = (sid: string) =>
  Number(get<any>(`SELECT COUNT(*) AS n FROM wa_log WHERE message_id = ? AND status = 'sent'`, sid)?.n ?? 0);

function rowStatus(sid: string) {
  return get<any>(`SELECT status, sent_count, failed_count FROM wa_scheduled WHERE id = ?`, sid);
}

/* دالة إرسال وهمية: بتسجل كل نداء، وبتاخد وقت عشان تفتح نافذة تزامن حقيقية. */
function fakeSender(opts: { delayMs?: number; onSend?: (phone: string, n: number) => void } = {}) {
  const calls: string[] = [];
  const sender = (async (to: string) => {
    calls.push(to);
    opts.onSend?.(to, calls.length);
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
    return { ok: true, mode: "api" as const };
  }) as unknown as typeof deliverMessage;
  return { calls, sender };
}

async function main() {
  reset();
  // رقم مربوط بميتا (وضع api) — التوكن متشفر بمفتاح التطوير المحلي.
  saveConnectionCredentials(TEACHER, "teacher", "1234567890", "EAAG-test-token-not-real");
  optInAll();

  const recipients = audienceFor(TEACHER, "all", COURSE);
  check("قايمة المستلمين اتقرت", recipients.length === 3, `${recipients.length} مستلم`);

  /* ===== حالة 1: تينكين متزامنين على نفس السطر المستحق ===== */
  const sid1 = schedule("تينك متزامن");
  const a = fakeSender({ delayMs: 250 });
  const b = fakeSender({ delayMs: 250 });
  const [ra, rb] = await Promise.all([
    runScheduledMessages(Date.now(), a.sender),
    runScheduledMessages(Date.now(), b.sender),
  ]);
  const totalSends = a.calls.length + b.calls.length;
  const st1 = rowStatus(sid1);
  check("تينك متزامن: كل مستلم اتبعت له مرة واحدة بس", totalSends === 3, `نداءات الإرسال = ${totalSends}`);
  check("تينك متزامن: سطر واحد في سجل الإرسال لكل مستلم", logCount(sid1) === 3, `سجلات = ${logCount(sid1)}`);
  // التينك التاني إما مالقاش السطر في الطابور أصلًا (لأن الحجز اتكتب قبل أي await)
  // أو لقي السطر وماربحش الحجز — الحالتين معناهم إن واحد بس اللي بعت.
  const loserIdle = (rb.due === 0 && ra.due === 1) || (ra.due === 0 && rb.due === 1)
    || (ra.claimed_lost ?? 0) + (rb.claimed_lost ?? 0) === 1;
  check("تينك متزامن: واحد بس اللي اشتغل على السطر", loserIdle,
    `ra=${JSON.stringify(ra)} rb=${JSON.stringify(rb)}`);

  // الحجز نفسه: نفس عبارة UPDATE مرتين ورا بعض — التانية لازم تلاقي 0 صفوف.
  const sidClaim = schedule("اختبار الحجز");
  const claimSql = `UPDATE wa_scheduled SET status = 'sending', claimed_at = ? WHERE id = ? AND status = 'pending'`;
  const c1 = run(claimSql, new Date().toISOString(), sidClaim);
  const c2 = run(claimSql, new Date().toISOString(), sidClaim);
  check("الحجز الذري: أول UPDATE بياخد الصف والتاني بيرجع 0", Number(c1?.changes ?? 0) === 1 && Number(c2?.changes ?? 0) === 0,
    `changes=${c1?.changes},${c2?.changes}`);
  check("تينك متزامن: الرصيد اتخصم مرة واحدة لكل مستلم (3 مش 6)", used() === 3, `units_used=${used()}`);
  check("تينك متزامن: السطر اتقفل كـsent", st1?.status === "sent" && Number(st1?.sent_count) === 3, `status=${st1?.status} sent_count=${st1?.sent_count}`);

  /* ===== حالة 2: رفض بعد الجدولة وقبل التشغيل ===== */
  reset();
  saveConnectionCredentials(TEACHER, "teacher", "1234567890", "EAAG-test-token-not-real");
  optInAll();
  const sid2 = schedule("رفض قبل التشغيل");
  run(`UPDATE wa_optins SET opted_out_at = ? WHERE phone IN ('01000000001','01000000002','01000000003')`, new Date().toISOString());
  const c = fakeSender();
  const rc = await runScheduledMessages(Date.now(), c.sender);
  check("رفض قبل التشغيل: مفيش أي إرسال", c.calls.length === 0, `نداءات = ${c.calls.length}`);
  check("رفض قبل التشغيل: مفيش سطر في سجل الإرسال", logCount(sid2) === 0, `سجلات = ${logCount(sid2)}`);
  check("رفض قبل التشغيل: مفيش استهلاك لأي رصيد/عدّاد", Number(rowStatus(sid2)?.sent_count ?? 0) === 0, `sent_count=${rowStatus(sid2)?.sent_count}`);
  check("رفض قبل التشغيل: الرصيد ماتلمسش", used() === 0, `units_used=${used()}`);
  check("رفض قبل التشغيل: السطر اتقفل كـempty", rowStatus(sid2)?.status === "empty", `status=${rowStatus(sid2)?.status}`);

  /* ===== حالة 3: رفض في نص الإرسال (بعد ما القايمة اتقرت) ===== */
  reset();
  saveConnectionCredentials(TEACHER, "teacher", "1234567890", "EAAG-test-token-not-real");
  optInAll();
  const sid3 = schedule("رفض في نص الإرسال");
  const d = fakeSender({
    onSend: (phone, n) => {
      if (n === 1) {
        // أول مستلم اتبعت له، وبعدها واحد تاني بيرفض — لازم يتخطى.
        run(`UPDATE wa_optins SET opted_out_at = ? WHERE phone = '01000000002'`, new Date().toISOString());
      }
    },
  });
  const rd = await runScheduledMessages(Date.now(), d.sender);
  check("رفض في نص الإرسال: المستلم اللي رفض بعد بداية التشغيل ماتبعتلوش", d.calls.length === 2, `نداءات = ${d.calls.length} (${d.calls.join(",")})`);
  check("رفض في نص الإرسال: سطر واحد بس اتسجل", logCount(sid3) === 2, `سجلات = ${logCount(sid3)}`);
  check("رفض في نص الإرسال: الرصيد اتخصم على اللي خرج بس (2 مش 3)", used() === 2, `units_used=${used()}`);
  check("رفض في نص الإرسال: العدّاد طابق اللي خرج فعلًا", Number(rowStatus(sid3)?.sent_count ?? 0) === 2, `sent_count=${rowStatus(sid3)?.sent_count} skipped=${rd.skipped}`);

  /* ===== حالة 4: سطر علق في sending (السيرفر وقع) ورجع بعد المهلة ===== */
  reset();
  saveConnectionCredentials(TEACHER, "teacher", "1234567890", "EAAG-test-token-not-real");
  optInAll();
  const sid4 = schedule("سطر معلق");
  run(`UPDATE wa_scheduled SET status = 'sending', claimed_at = ? WHERE id = ?`, new Date(Date.now() - 11 * 60_000).toISOString(), sid4);
  const e = fakeSender();
  await runScheduledMessages(Date.now(), e.sender);
  check("سطر معلق: اترجع للطابور واترسل مرة واحدة", e.calls.length === 3 && logCount(sid4) === 3, `نداءات = ${e.calls.length} سجلات = ${logCount(sid4)}`);

  /* ===== حالة 5: مفيش رصيد — مفيش إرسال ولا خصم ===== */
  reset();
  saveConnectionCredentials(TEACHER, "teacher", "1234567890", "EAAG-test-token-not-real");
  optInAll();
  resetCredits(null); // مفيش دفعة رصيد خالص
  const sidNo = schedule("من غير رصيد");
  const g = fakeSender();
  const rg2 = await runScheduledMessages(Date.now(), g.sender);
  check("من غير رصيد: مفيش أي إرسال", g.calls.length === 0, `نداءات = ${g.calls.length}`);
  check("من غير رصيد: السطر فضل مستني (مش اتحرق)", rowStatus(sidNo)?.status === "pending", `status=${rowStatus(sidNo)?.status} waiting=${rg2.waiting}`);
  check("من غير رصيد: مفيش خصم", used() === 0, `units_used=${used()}`);
  resetCredits(1); // رصيد وحدة واحدة لـ3 مستلمين
  const h = fakeSender();
  await runScheduledMessages(Date.now(), h.sender);
  check("رصيد وحدة واحدة: بيطلع رسالة واحدة بس مش 3", h.calls.length === 1, `نداءات = ${h.calls.length} units_used=${used()}`);
  check("رصيد وحدة واحدة: مفيش خصم زيادة عن المتاح", used() === 1, `units_used=${used()}`);
  check("رصيد وحدة واحدة: السطر فضل مستني مش اتحرق", rowStatus(sidNo)?.status === "pending", `status=${rowStatus(sidNo)?.status}`);
  // الرصيد رجع: اللي اتبعت خلاص مابيتكررش، والباقي بيخرج.
  resetCredits(10);
  const k = fakeSender();
  await runScheduledMessages(Date.now(), k.sender);
  check("بعد ما الرصيد رجع: الباقي بس اللي اتبعت (2 مش 3)", k.calls.length === 2, `نداءات = ${k.calls.length}`);

  /* ===== حالة 6: تشغيل تاني بعد ما السطر خلص — مفيش إرسال مكرر ===== */
  const f = fakeSender();
  await runScheduledMessages(Date.now(), f.sender);
  check("تشغيل تاني بعد الخلاص: مفيش إرسال مكرر", f.calls.length === 0, `نداءات = ${f.calls.length}`);

  /* ===== فصل أكواد المنصة عن رسايل المدرس ===== */
  const { readFileSync } = await import("node:fs");
  const authSrc = readFileSync("src/lib/auth.ts", "utf8");
  const otpFn = authSrc.slice(authSrc.indexOf("export function requestOtp"), authSrc.indexOf("export const SANDBOX_OTP_CODE"));
  check("أكواد المنصة: مسار الـOTP مابيلمسش اتصال أي مدرس ولا جدول رسايله",
    !/wa_connections|wa_scheduled|wa_log|connectionCredentials/.test(otpFn) && /otp_codes/.test(otpFn));
  const runnerSrc = readFileSync("src/lib/wa-scheduled-runner.ts", "utf8");
  check("رسايل المدرس: مسار الجدولة مابيلمسش أكواد المنصة",
    !/otp_codes|requestOtp|SANDBOX_OTP/.test(runnerSrc));

  console.log(failed === 0 ? "\nكل الحالات نجحت" : `\n${failed} حالة فشلت`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("خطأ في الاختبار:", err);
  process.exit(1);
});
