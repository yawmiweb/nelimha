#!/usr/bin/env node
/**
 * حارس المنطقة الزمنية: أي وقت مخزّن لازم يتفسّر بتوقيت مصر عن طريق src/lib/tz.ts.
 * بيمنع بناء datetime باليد من نص (`new Date(`${day}T${time}`)`) أو قراءة UTC كأنه محلي.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const skip = new Set(["src/lib/tz.ts", "src/lib/db.ts"]);
const files = [];
const walk = (p) => {
  for (const name of readdirSync(p)) {
    const full = join(p, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(name) && !skip.has(full)) files.push(full);
  }
};
for (const r of ["src/app", "src/lib", "src/components"]) { try { walk(r); } catch { /* مش موجود */ } }

const problems = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, "").replace(/^\s*\*.*$/, "");
    if (/new Date\(\s*`[^`]*T\$\{/.test(code)) problems.push(`${file}:${i + 1} datetime اتبنى باليد — استخدم cairoToIso`);
    const dateOnlyMarker = /T00:00:00Z/.test(code);
    if (!dateOnlyMarker && /new Date\(\s*`[^`]*T\d{2}:\d{2}/.test(code)) problems.push(`${file}:${i + 1} datetime نصي من غير منطقة — استخدم cairoToIso`);
    if (/toISOString\(\)\.slice\(\s*11/.test(code)) problems.push(`${file}:${i + 1} قراءة ساعة من UTC — استخدم hhmmInCairo`);
    if (!dateOnlyMarker && /new Date\([^)]*getFullYear\(\)/.test(code)) problems.push(`${file}:${i + 1} بناء تاريخ بالتوقيت المحلي للخادم — استخدم تقويم مصر`);
  });
}
if (problems.length) {
  console.error("وقت مخزّن بيتفسّر من غير منطقة (Africa/Cairo):");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log("تمام: كل الأوقات المخزّنة بتعدّي على src/lib/tz.ts.");
