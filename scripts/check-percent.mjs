#!/usr/bin/env node
/**
 * حارس النِسب: علامة النسبة ممنوعة تتكتب بالإيد في أي واجهة.
 * المصدر الوحيد هو <Pct> في components/ui.tsx (وبيستخدم ar() في lib/format.ts).
 *
 * اللي بيتفحص: أي «٪» أو «%» في نص أو JSX.
 * اللي بيتجاهل: SQL LIKE، وباقي القسمة (%)، وأنماط CSS/SVG، والتعليقات.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../src", import.meta.url).pathname;
const ALLOW = new Set([
  "components/ui.tsx",   // مكوّن Pct
  "lib/format.ts",     // pct() — المصدر الوحيد
  "lib/stats.ts",      // نص تصدير CSV، مش واجهة
]);
const CSS_LINE = /(style=|style\.|insetInlineStart|translateX|radialGradient|gridTemplateColumns|repeat\(|width:|height:|top:|left:|right:|bottom:|padding|margin|line-height|flexBasis|max-|min-|offset|cx=|cy=|r=|mask|zoom)/;
const SQL_LINE = /(LIKE|SELECT|WHERE|INSERT|UPDATE|DELETE)\s/i;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(full);
  }
  return out;
}

const problems = [];
for (const file of walk(ROOT)) {
  const rel = file.slice(ROOT.length + 1);
  if (ALLOW.has(rel)) continue;
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (!/[٪%]/.test(line)) return;
    const t = line.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
    if (CSS_LINE.test(t)) return;
    if (SQL_LINE.test(t)) return;
    if (/^(const|let|var)\b/.test(t) && !/[٪]/.test(t)) return;        // حساب داخلي (باقي قسمة)
    const arabicSign = /[٪]/.test(t);
    if (/params\.push|LIKE|linear-gradient/.test(t)) return;                          // باراميترات SQL
    const shownPercent = /[}\)\d\u0660-\u0669]\s*%(?!\s*[A-Za-z_$0-9])/.test(t);
    if (!arabicSign && !shownPercent) return;
    problems.push(`${rel}:${i + 1}  ${t.slice(0, 110)}`);
  });
}

// حارس تاني: ممنوع أرقام هندية ٠١٢٣٤٥٦٧٨٩ في أي نص — الأرقام لاتينية في المنصة كلها.
const AR_DIGIT = /[\u0660-\u0669]/;
const AR_ALLOW = new Set(["lib/format.ts"]);
for (const file of walk(ROOT)) {
  const rel = file.slice(ROOT.length + 1);
  if (AR_ALLOW.has(rel)) continue;
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (AR_DIGIT.test(line)) problems.push(`${rel}:${i + 1}  رقم هندي: ${line.trim().slice(0, 110)}`);
  });
}

if (problems.length) {
  console.error("علامة نسبة مكتوبة برة مكوّن Pct:\n" + problems.join("\n"));
  process.exit(1);
}
console.log("تمام: كل النِسب بتمر من Pct.");
