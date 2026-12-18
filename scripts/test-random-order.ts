/**
 * حارس: ترتيب الأسئلة العشوائي لازم يبقى ثابت جوه المحاولة الواحدة،
 * ومختلف بين محاولتين مختلفتين (يعني مش نفس الخلطة لكل الطلاب).
 */
import { questionsForAttempt } from "../src/lib/assessment";

const qs = Array.from({ length: 20 }, (_, i) => ({ id: `q${i + 1}`, position: i + 1 }));
const a1 = questionsForAttempt(qs, "random", "att_AAAA");
const a1b = questionsForAttempt(qs, "random", "att_AAAA");
const a2 = questionsForAttempt(qs, "random", "att_BBBB");
const orig = questionsForAttempt(qs, "original", "att_AAAA");

const same = (x: { id: string }[], y: { id: string }[]) => x.every((q, i) => q.id === y[i].id);
const checks = [
  ["نفس المحاولة = نفس الترتيب", same(a1, a1b)],
  ["محاولة تانية = ترتيب مختلف", !same(a1, a2)],
  ["الترتيب الأصلي زي ما هو", same(orig, qs)],
  ["مفيش سؤال ضاع أو اتكرر", a1.length === qs.length && new Set(a1.map((q) => q.id)).size === qs.length],
];
let bad = 0;
for (const [label, ok] of checks) { console.log(`${ok ? "✓" : "✗"} ${label}`); if (!ok) bad++; }
if (bad) process.exit(1);
console.log("تمام: الترتيب العشوائي ثابت جوه المحاولة ومختلف بين الطلاب.");
