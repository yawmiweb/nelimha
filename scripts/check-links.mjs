#!/usr/bin/env node
/**
 * حارس اللينكات الميتة: زرار بيوّدي لنفس الصفحة اللي هو فيها = زرار ميت.
 * 1) أي page.tsx فيه href بيساوي مسار الصفحة نفسه (مش hash، ومش داخل القائمة الجانبية).
 * 2) كوفر PlatformCover: الـCTA بتاعه مايشاورش على الصفحة اللي الكوفر معروض فيها.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = new URL("../src", import.meta.url).pathname;
const walk = (d, out = []) => {
  for (const n of readdirSync(d)) {
    const f = join(d, n);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (/\.tsx$/.test(n)) out.push(f);
  }
  return out;
};
const files = walk(SRC);
const routeOf = (f) =>
  "/" + relative(SRC, f).replace(/^app\//, "").replace(/\/page\.tsx$/, "").replace(/\([^)]*\)\/?/g, "");

const problems = [];

// 1) self-links inside page files
for (const f of files) {
  if (!/page\.tsx$/.test(f)) continue;
  const route = routeOf(f).replace(/\/$/, "") || "/";
  if (route === "/") continue;
  const s = readFileSync(f, "utf8");
  s.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/href="(\/[^"?#]*)"/g)) {
      if (m[1] === route) problems.push(`${relative(SRC, f)}:${i + 1} لينك للصفحة نفسها: ${m[1]}`);
    }
  });
}

// 2) PlatformCover CTA pointing at the host page
const coverFile = files.find((f) => /components\/PlatformCover\.tsx$/.test(f));
if (coverFile) {
  const cover = readFileSync(coverFile, "utf8");
  const hrefs = new Map();
  for (const m of cover.matchAll(/(\w+):\s*\{[^}]*href:\s*"([^"]+)"/g)) hrefs.set(m[1], m[2]);
  for (const f of files) {
    if (!/page\.tsx$/.test(f)) continue;
    const route = routeOf(f).replace(/\/$/, "") || "/";
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/<PlatformCover[^>]*variant="(\w+)"/g)) {
      const href = hrefs.get(m[1]);
      if (href && href === route) problems.push(`${relative(SRC, f)} كوفر «${m[1]}» بيرجّع لنفس الصفحة (${href})`);
    }
  }
}

// اختبار الحارس نفسه
const SELF = /href="(\/[^"?#]*)"/;
if (!SELF.test('<Link href="/app/teacher">x</Link>')) {
  console.error("اختبار الحارس فشل: مش بيمسك لينك ثابت");
  process.exit(1);
}

if (problems.length) {
  console.error("لاقيت لينكات ميتة:");
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log("تمام: مفيش زرار بيرجّع لنفس الصفحة.");
