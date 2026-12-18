/** حارس سلوكي: زرار «ابدأ الآن» لازم يمنع في نفس الحالات اللي السيرفر بيرفضها. */
import { attemptGate } from "../src/lib/attempt-gate";

const future = new Date(Date.now() + 3 * 86400000).toISOString();
const past = new Date(Date.now() - 3 * 86400000).toISOString();
const cases: [string, any, number, string, boolean, string | null][] = [
  ["منشور ومفتوح", { attempts_allowed: 2 }, 0, "published", true, null],
  ["قبل وقت الفتح", { attempts_allowed: 2, opens_at: future }, 0, "published", false, "يفتح"],
  ["بعد آخر موعد بدون سماح", { attempts_allowed: 2, closes_at: past, allow_late: false }, 0, "published", false, "انتهى موعد"],
  ["بعد آخر موعد مع سماح", { attempts_allowed: 2, closes_at: past, allow_late: true }, 0, "published", true, null],
  ["المحاولات مستهلكة", { attempts_allowed: 2 }, 2, "published", false, "المحاولات"],
  ["مش منشور", { attempts_allowed: 2 }, 0, "draft", false, "مش منشور"],
];

let failed = 0;
for (const [name, settings, used, status, expectCan, reasonPart] of cases) {
  const gate = attemptGate(settings, used, status);
  const ok = gate.canStart === expectCan && (reasonPart === null ? gate.reason === null : !!gate.reason && gate.reason.includes(reasonPart));
  if (!ok) {
    failed += 1;
    console.error(`  فشل: ${name} → canStart=${gate.canStart} reason=${gate.reason}`);
  }
}
if (failed) {
  console.error(`حارس بوابة البدء: ${failed} حالة غلط`);
  process.exit(1);
}
console.log(`تمام: ${cases.length} حالات بوابة البدء زي ما السيرفر بيتوقع.`);
