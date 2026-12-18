#!/usr/bin/env node
/**
 * حارس صيغة الوقت: ممنوع أي وقت يتعرض في الواجهة بصيغة 24 ساعة،
 * وممنوع أي وقت مخزّن (time_hhmm) يتطبع من غير formatTime.
 * السبب: المنصة كلها بتعرض «06:00 م»، وخانة جدول كانت بتعرض «18:00».
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["src/app", "src/components"];
const files = [];
const walk = (p) => {
  for (const name of readdirSync(p)) {
    const full = join(p, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(tsx|jsx)$/.test(name)) files.push(full);
  }
};
for (const r of roots) { try { walk(r); } catch { /* مجلد مش موجود */ } }

const problems = [];
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    // 1) وقت مخزّن بيتطبع من غير الدالة الموحّدة
    if (/time_hhmm/.test(line) && !/formatTime\s*\(/.test(line) && !/^\s*(import|export|\/\/)/.test(line)) {
      problems.push(`${file}:${i + 1} وقت الجدول بيتعرض من غير formatTime`);
    }
    // 2) وقت 24 ساعة مكتوب كنص ظاهر في JSX
    const text = line.replace(/\/\/.*$/, "");
    if (/https?:/.test(text)) return;
    const m = />[^<>{}]*\b([01]?\d|2[0-3]):[0-5]\d\b[^<>{}]*</.exec(text);
    if (m && !/[صم]/.test(m[0])) problems.push(`${file}:${i + 1} وقت بصيغة 24 ساعة في الواجهة: ${m[0].trim()}`);
  });
}

if (problems.length) {
  console.error("ممنوع وقت بصيغة 24 ساعة في الواجهة — استخدم formatTime من @/lib/format:");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log("تمام: كل الأوقات في الواجهة بصيغة 12 ساعة من formatTime.");
