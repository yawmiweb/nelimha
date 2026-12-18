/**
 * حارس: رصيد الرسايل — الباقي بيتصفّر عند التجديد، والمنع بعد الانتهاء أو خلوص الرصيد.
 * بيشتغل على قاعدة مؤقتة في /tmp عشان مايلمسش أي داتا حقيقية.
 */
import fs from "node:fs";
import path from "node:path";

const dir = fs.mkdtempSync(path.join("/tmp", "credits-test-"));
process.env.TURSO_ENABLED = "0";
process.env.DATABASE_PATH = path.join(dir, "t.db");

async function main() {
  const { run } = await import("../src/lib/db");
  const { grantCredits, creditsSummary, canSend } = await import("../src/lib/credits");
  run(`CREATE TABLE message_credits (id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, plan_id TEXT, channel TEXT NOT NULL DEFAULT 'whatsapp', units_total INTEGER NOT NULL DEFAULT 0, units_used INTEGER NOT NULL DEFAULT 0, starts_at TEXT NOT NULL, expires_at TEXT, status TEXT NOT NULL DEFAULT 'active', closed_reason TEXT, created_at TEXT NOT NULL)`);

  const first = grantCredits({ teacherUserId: "t1", channel: "sms", units: 500, validityDays: 30 });
  run(`UPDATE message_credits SET units_used = 200 WHERE id = ?`, first.id);
  const before = creditsSummary("t1", "sms")!;
  const second = grantCredits({ teacherUserId: "t1", channel: "sms", units: 500, validityDays: 30 });
  const after = creditsSummary("t1", "sms")!;
  const oldRow = (await import("../src/lib/db")).get<any>(`SELECT * FROM message_credits WHERE id = ?`, first.id);

  // رصيد منتهي: تاريخ انتهاء في الماضي
  grantCredits({ teacherUserId: "t2", channel: "sms", units: 10, validityDays: 1 });
  run(`UPDATE message_credits SET expires_at = '2020-01-01T00:00:00Z' WHERE teacher_user_id = 't2'`);
  const expiredGate = canSend("t2", "sms");

  // رصيد خلص
  grantCredits({ teacherUserId: "t3", channel: "whatsapp", units: 1, validityDays: 30 });
  run(`UPDATE message_credits SET units_used = 1 WHERE teacher_user_id = 't3'`);
  const emptyGate = canSend("t3", "whatsapp");
  const noCreditGate = canSend("t4", "whatsapp");

  const checks: [string, boolean][] = [
    ["الدفعة الأولى 500 ومتبقي 300 بعد استخدام 200", before.total === 500 && before.remaining === 300],
    ["التجديد بيدّي دفعة جديدة كاملة 500", after.total === 500 && after.remaining === 500 && after.used === 0],
    ["الدفعة القديمة اتقفلت ومتبقيها اتصفّر", oldRow?.status === "replaced" && /اتصفّر/.test(String(oldRow?.closed_reason))],
    ["الرصيد المنتهي بيمنع الإرسال برسالة عربية", expiredGate.ok === false && /انتهى/.test(expiredGate.error ?? "")],
    ["الرصيد اللي خلص بيمنع الإرسال", emptyGate.ok === false && /خلص/.test(emptyGate.error ?? "")],
    ["مفيش رصيد خالص بيمنع الإرسال", noCreditGate.ok === false && /مفيش رصيد/.test(noCreditGate.error ?? "")],
  ];
  let bad = 0;
  for (const [label, ok] of checks) { console.log(`${ok ? "✓" : "✗"} ${label}`); if (!ok) bad++; }
  fs.rmSync(dir, { recursive: true, force: true });
  if (bad) process.exit(1);
  console.log("تمام: رصيد الرسايل بيتصفّر عند التجديد وبيتقفل عند الانتهاء أو الخلوص.");
}
main().catch((e) => { console.error(e); process.exit(1); });
