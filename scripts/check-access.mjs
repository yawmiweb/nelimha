#!/usr/bin/env node
/**
 * حارس الصلاحيات: الحساب اللي مالوش أي دور مايدخلش أي مسار تحت /app.
 * البوابة في app/layout.tsx، وrequireRoles بيبعت الحساب اللي مالوش دور
 * لصفحة /no-access واضحة. الاختبارات دي بتفشل لو أي حلقة من السلسلة اتشالت.
 */
import { readFileSync, existsSync } from "node:fs";

const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const fail = [];

const layout = read("src/app/app/layout.tsx");
if (!/roles\.length === 0/.test(layout) || !/redirect\("\/no-access"\)/.test(layout)) {
  fail.push("src/app/app/layout.tsx: مفيش بوابة تمنع الحساب اللي مالوش دور من /app");
}

const access = read("src/lib/access.ts");
const requireRoles = access.slice(access.indexOf("export async function requireRoles"));
if (!/u\.roles\.length === 0/.test(requireRoles) || !/redirect\("\/no-access"\)/.test(requireRoles.slice(0, 600))) {
  fail.push("src/lib/access.ts: requireRoles مش بيبعت الحساب اللي مالوش دور لـ/no-access");
}

if (!existsSync("src/app/(auth)/no-access/page.tsx")) {
  fail.push("صفحة /no-access مش موجودة — الحساب اللي مالوش دور هيلاقي صفحة بيضا");
}

const student = read("src/app/app/student/layout.tsx");
if (!/requireRoles\(\["student"\]/.test(student)) {
  fail.push("src/app/app/student/layout.tsx: منطقة الطالب مش بتتطلب دور student");
}

// بذر الديمو اتنقل لسكريبت منفصل (مش مسار الإقلاع)، والحارس بيتابعه هناك.
const seedFile = read("src/lib/seed-demo.ts");
const seed = seedFile.slice(seedFile.indexOf("function ensureDemoLimitStudent"));
if (!/NOT EXISTS \(SELECT 1 FROM user_roles WHERE user_id = 'usr_demo_limit' AND role = 'student'\)/.test(seed.slice(0, 2000))) {
  fail.push("src/lib/seed-demo.ts: صف دور الطالب الديمو مش مضمون لو المستخدم موجود");
}
// مسار الإقلاع ممنوع فيه أي كتابة على الداتابيز.
const boot = read("src/lib/db.ts");
const readyFn = boot.slice(boot.indexOf("function ready()"), boot.indexOf("export const db: any"));
if (/ALTER TABLE|CREATE TABLE|INSERT |UPDATE |DELETE /.test(readyFn)) {
  fail.push("src/lib/db.ts: مسار الإقلاع فيه كتابة على الداتابيز — لازم يبقى قراءة بس");
}

// ربط ولي الأمر: التأكيد من الطالب نفسه، مش من اللي طلب.
const parentActions = read("src/app/app/parent/actions.ts");
const respond = parentActions.slice(parentActions.indexOf("export async function respondLinkAction"));
if (!/requested_by !== "student"/.test(respond.slice(0, 900))) {
  fail.push("src/app/app/parent/actions.ts: ولي الأمر يقدر يأكد طلب الربط اللي هو طلبه");
}
const studentActions = read("src/app/app/student/actions.ts");
if (!/export async function respondParentLinkAction/.test(studentActions) || !/requested_by = 'parent'/.test(studentActions)) {
  fail.push("src/app/app/student/actions.ts: مفيش تأكيد من الطالب لطلب ربط ولي الأمر");
}

// كل صيغة عدّ في COUNTED لازم يكون معاها unitOne، عشان مفيش «1 كورس» في أي مكان.
const formatSrc = read("src/lib/format.ts");
const counted = formatSrc.slice(formatSrc.indexOf("export const COUNTED"), formatSrc.indexOf("} as const satisfies"));
for (const line of counted.split("\n")) {
  if (!/^\s{2}\w+: \{/.test(line)) continue;
  if (!/unitOne:/.test(line)) fail.push(`src/lib/format.ts: صيغة عدّ من غير unitOne → ${line.trim().slice(0, 60)}`);
}
// الفريلانسر مايدخلش منطقة الطالب ولا أي لوحة تانية بالغلط: بيتوجه لمساحته.
if (!/r\.role === "freelancer"\)+ redirect\("\/app\/freelancer"\)/.test(access)) {
  fail.push("src/lib/access.ts: الفريلانسر مش بيتوجه لمساحته /app/freelancer");
}

// تسجيل الفريلانسر مقفول في السيرفر وفي الصفحة لحد ما مساحته تفتح.
const authActions = read("src/app/(auth)/actions.ts");
if (!/role === "freelancer"\) redirect\(`\/signup\/freelancer`\)/.test(authActions)) {
  fail.push("src/app/(auth)/actions.ts: تسجيل الفريلانسر مفتوح في السيرفر");
}
const signupRole = read("src/app/(auth)/signup/[role]/page.tsx");
if (!/role === "freelancer"/.test(signupRole) || !/لم يُفتح بعد/.test(signupRole)) {
  fail.push("src/app/(auth)/signup/[role]/page.tsx: صفحة تسجيل الفريلانسر لسه بتعرض فورم");
}
const signupChooser = read("src/app/(auth)/signup/page.tsx");
if (!/soon: true/.test(signupChooser) || !/قريبًا/.test(signupChooser)) {
  fail.push("src/app/(auth)/signup/page.tsx: كارت الفريلانسر لسه بيسجّل");
}

if (fail.length) {
  console.error("حارس الصلاحيات لاقى مشاكل:");
  for (const f of fail) console.error(" - " + f);
  process.exit(1);
}

// قاعدة: أي قراءة من parent_student_links لازم تتأكد من سجل الموافقة (decided_at).
// صف active من غير decided_at = ربط قديم من غير دليل موافقة، وممنوع يمنح وصول.
{
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const { join, relative } = await import("node:path");
  const SRC = new URL("../src", import.meta.url).pathname;
  const walk = (d, out = []) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) walk(f, out); else if (/\.(ts|tsx)$/.test(n)) out.push(f); } return out; };
  const bad = [];
  for (const f of walk(SRC)) {
    const r = relative(SRC, f);
    if (r === "lib/parent-links.ts") continue;
    readFileSync(f, "utf8").split("\n").forEach((line, i) => {
      if (!/parent_student_links/.test(line)) return;
      if (!/status\s*=\s*'active'/.test(line)) return;
      if (/decided_at/.test(line)) return;
      bad.push(`${r}:${i + 1}`);
    });
  }
  if (bad.length) {
    console.error("قراءة ربط ولي أمر من غير تحقق من الموافقة (decided_at):");
    for (const b of bad) console.error(" - " + b);
    process.exit(1);
  }
}

// بيانات الطالب الحسّاسة ممنوعة على المدرس: الدين واللغة التانية والرقم القومي
// دورهم إن المنصة تعرض كورسات مناسبة للطالب، مش إنهم يتعرضوا لحد تاني.
const teacherPages = [
  "src/app/app/teacher/students/[id]/page.tsx",
];
for (const p of teacherPages) {
  const src = read(p);
  if (!src) continue;
  for (const field of ["religion", "second_language", "national_id"]) {
    if (new RegExp(`\\b${field}\\b`).test(src)) {
      fail.push(`${p}: بيقرا/بيعرض «${field}» — ممنوع على المدرس (استعلام من غير الحقول دي)`);
    }
  }
}

// مفيش حساب بيتفعّل لوحده: التفعيل بس من قرار الإدارة (أو زرع الديمو).
import { readdirSync, statSync } from "node:fs";
const walkFiles = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    const p = `${dir}/${n}`;
    if (statSync(p).isDirectory()) walkFiles(p, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
};
const allowed = new Set(["src/app/app/admin/actions.ts", "src/lib/seed-demo.ts", "src/lib/seed.ts"]);
for (const p of [...walkFiles("src/app"), ...walkFiles("src/lib")]) {
  if (allowed.has(p)) continue;
  const src = readFileSync(p, "utf8");
  if (/UPDATE users SET status\s*=\s*'active'/.test(src)) {
    fail.push(`${p}: بيفعّل حساب من غير قرار الإدارة — التفعيل من /app/admin بس`);
  }
}

if (fail.length) {
  console.error("حارس الصلاحيات فشل:");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log("تمام: بوابة الأدوار وبيانات الطالب الحسّاسة زي ما هي.");
