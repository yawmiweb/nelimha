#!/usr/bin/env node
/**
 * إثبات شرط ربط ولي الأمر: الرابط بيمنح وصول بس لو فيه سجل موافقة (decided_at).
 * الاختبار بيشغّل الشرطين — القديم (status بس) والجديد (status + decided_at) —
 * على نفس الصفوف، وبيتأكد إن الشرط الجديد هو اللي مكتوب فعلاً في الكود.
 */
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/lib/parent-links.ts", import.meta.url), "utf8");
const SQL_RULE = src.match(/VALID_LINK_SQL\s*=\s*"([^"]+)"/)?.[1] ?? "";

const oldRule = (l) => l.status === "active";
const newRule = (l) => l.status === "active" && l.decided_at != null && l.decided_at !== "";

const CASES = [
  { name: "رابط قديم: active من غير سجل موافقة", row: { status: "active", decided_at: null }, old: true, now: false },
  { name: "رابط موافَق عليه", row: { status: "active", decided_at: "2026-12-18T05:00:00Z" }, old: true, now: true },
  { name: "رابط لسه معلّق", row: { status: "pending", decided_at: null }, old: false, now: false },
  { name: "رابط مرفوض", row: { status: "rejected", decided_at: "2026-12-18T05:00:00Z" }, old: false, now: false },
];

let failed = false;
console.log("شرط الكود:", SQL_RULE || "(مش لاقيه)");
if (!/decided_at IS NOT NULL/.test(SQL_RULE)) {
  console.error("فشل: شرط الكود مش بيتحقق من decided_at");
  failed = true;
}
for (const c of CASES) {
  const before = oldRule(c.row);
  const after = newRule(c.row);
  const ok = before === c.old && after === c.now;
  console.log(`${ok ? "✓" : "✗"} ${c.name} — قبل الإصلاح: ${before ? "بيمنح وصول" : "مابيمنحش"} · بعده: ${after ? "بيمنح وصول" : "مابيمنحش"}`);
  if (!ok) failed = true;
}
if (failed) {
  console.error("\nالاختبار فشل: شرط ربط ولي الأمر مش زي المتوقع.");
  process.exit(1);
}
console.log("\nتمام: صف active من غير decided_at مابيمنحش وصول، والموافَق عليه بيمنح.");
