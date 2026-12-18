/** اختبار ذهاب وعودة لتوقيت مصر: تخزين ← قراءة ← عرض ← حساب النزول. */
import { cairoToIso, hhmmInCairo, cairoDayKey, allDayKey } from "../src/lib/tz";
import { formatTime } from "../src/lib/format";
import { parseWhen, whenDeadline } from "../src/lib/when";

let failed = 0;
const strip = (v: unknown) => String(v).replace(/[\u200e\u200f\u202a-\u202e]/g, "").replace(/\u00a0/g, " ");
const eq = (label: string, got: unknown, want: unknown) => {
  if (strip(got) !== strip(want)) { failed++; console.error(`فشل: ${label}\n  متوقع: ${want}\n  طلع:   ${got}`); }
};

// الشتاء: مصر +2
eq("شتاء 06:00 م → UTC", cairoToIso("2026-11-21", "18:00"), "2026-11-21T16:00:00.000Z");
eq("شتاء قراءة رجوع", hhmmInCairo("2026-11-21T16:00:00.000Z"), "18:00");
eq("شتاء عرض", formatTime("2026-11-21T16:00:00.000Z"), "06:00 م");
// الصيف: مصر +3
eq("صيف 06:00 م → UTC", cairoToIso("2026-07-15", "18:00"), "2026-07-15T15:00:00.000Z");
eq("صيف قراءة رجوع", hhmmInCairo("2026-07-15T15:00:00.000Z"), "18:00");
eq("صيف عرض", formatTime("2026-07-15T15:00:00.000Z"), "06:00 م");
// وقت مخزّن من الجدول «HH:MM» بيتعرض زي ما هو
eq("خانة الجدول 18:00", formatTime("18:00"), "06:00 م");
eq("خانة الجدول 00:30", formatTime("00:30"), "12:30 ص");
// اليوم بيتقلب بتوقيت مصر مش UTC
eq("يوم مصر بعد نص ليل UTC", cairoDayKey("2026-11-21T22:30:00.000Z"), "2026-11-22");
// التاريخ بس = يوم كامل بتوقيت مصر
const w = parseWhen("2026-12-25");
eq("تاريخ بس", w?.dateOnly, true);
eq("آخر لحظة في اليوم", whenDeadline("2026-12-25"), Date.parse(cairoToIso("2026-12-25")) + 86400000 - 1);

// يوم كامل: تاريخ صافي زي ما هو، وأي لحظة قديمة بتتحول لتاريخ مصر من غير ساعة
eq("يوم كامل نص", allDayKey("2026-12-25"), "2026-12-25");
eq("يوم كامل من لحظة UTC", allDayKey("2026-12-25T00:00:00.000Z"), "2026-12-25");
eq("يوم كامل من لحظة مصر", allDayKey("2026-12-24T22:00:00.000Z"), "2026-12-25");

if (failed) { console.error(`\n${failed} اختبار توقيت فشل`); process.exit(1); }
console.log("تمام: توقيت مصر ذهاب وعودة على 13 حالة (شتاء وصيف).");
