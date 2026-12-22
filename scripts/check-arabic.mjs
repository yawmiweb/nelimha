#!/usr/bin/env node
/**
 * حارس النص العربي: قواعد العدّ والأرقام في أي واجهة.
 * 1) ممنوع رقم عربي-هندي (٠١٢…) في الكود — الأرقام لاتينية عبر ar().
 * 2) ممنوع رقم ملزوق بالمثنى: «2 سؤالان». المثنى بييجي لوحده من count()/countPhrase().
 * المصدر الوحيد: count/countN/countPhrase في lib/format.ts.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../src", import.meta.url).pathname;
const EAST = /[\u0660-\u0669\u06F0-\u06F9]/;
const DUAL = "(?:سؤالان|درجتان|عنصران|كورسان|طالبان|مدرسان|محاضرتان|رسالتان|محاولتان|تقييمان|يومان|ساعتان|دقيقتان|نقطتان|كتابان|طلبان|ملفان|قسمان|صفحتان|إشعاران|درسان|مهمتان)";
const NUM_THEN_DUAL = new RegExp(`\\$\\{\\s*ar\\([^)]*\\)\\s*\\}\\s*${DUAL}`);
// 3) ممنوع رقم ملزوق بكلمة «جنيه» أو بحرف «ج» المختصر — العملة بتتكتب عبر money()/poundsText() بس.
const NUM_JINEEH = /\$\{[^{}]*\}\s*جنيه/;
const SHORT_EGP = /\$\{[^{}]*\}\s*ج(?=[\s·(])/;
// 4) ممنوع «1» قبل اسم مفرد — الواحد بييجي بصيغته من countPhrase() («طلب واحد»).
const ONE_SINGULAR = /(?<![\w$])1\s+(?:طلب|رسالة|كورس|اشتراك|مستخدم|طالب|مدرس|سؤال|ملف|يوم|ساعة|دقيقة|عنصر|تذكرة|درس|محاضرة|نقطة|درجة|حساب)\b/;
// 5) ممنوع لابل كارت فيه اسم معدود بصيغة ثابتة: «2 تذاكر دعم مفتوحة».
//    اللابل بيمر من agree() عشان المثنى والجمع يظبطوا مع العدد: «تذكرتان»، «تذاكر».
// 6) أي صيغة عدّ لازم معاها unitOne: الواحد بييجي «طلب واحد» مش «1 طلب».
//    count() بيرجّع unitOne لو موجود، فمن غيرها بيرجع رقم ملزوق باسم مفرد.
// 10) ممنوع الشرطة الطويلة «—» أو «–» في أي نص: الجملة بتفصل بفاصلة «،» أو نقطة.
//    الاستثناء الوحيد: شرطة لوحدها كقيمة فاضية في خانة ("—" أو >—<).
const BAD_DASH = /[—–]/;
function badDash(line) {
  const stripped = line
    .replace(/"[—–]"/g, '""').replace(/'[—–]'/g, "''").replace(/`[—–]`/g, "``")
    .replace(/>\s*[—–]\s*</g, "><");
  return BAD_DASH.test(stripped);
}

const COUNT_LINE = /count\([^;]*\bone:\s*"/;
const UNIT_ONE = /unitOne:\s*"/;
// 7) ممنوع رقم من متغير ملزوق باسم مفرد عربي جوه JSX: «{n} طالب»، «{n}</b> امتحان».
//    دي اللي عدّت من كل الحروسات قبل كده لأنها مش بتمر من count() أصلاً.
const JSX_NUM_SINGULAR = /\{[a-zA-Z_][a-zA-Z0-9_.\[\]]*\}(?:<\/b>)?[ \u00A0]{0,2}(?:طلب|رسالة|كورس|محاضرة|امتحان|واجب|درس|طالب|مدرس|سؤال|يوم|دقيقة|ساعة|كتاب|ملف|درجة|نقطة|قسم|عنصر|إشعار|صفحة|مستخدم|كلمة|رابط)(?![\u0621-\u064A])/;
// 8) ممنوع عرض اسم الصف الخام — «الصف الثالث الثانوي (الثانوية العامة)».
//    الاسم بيتعرض عبر plainGrade() (أو shortGrade() في الكروت) عشان القوس ما يتكررش.
const RAW_GRADE_JSX = /\{[^{}]*\b(?:grade_name|gradeName)\b[^{}]*\}/;
const GRADE_OPTION = /\{[a-zA-Z_][a-zA-Z0-9_.]*\.name_ar\}/;
const GRADE_PAREN = /\((?:الثانوية العامة|الثانوية الأزهرية)\)/;
// 9) بادج الصف بشكل واحد: gradeBadge() («الصف الثالث الثانوي») في كل شاشة.
//    shortGrade() شكل تاني («الثالث الثانوي») وممنوع بره lib/format.ts.
const SHORT_GRADE = /\bshortGrade\s*\(/;
const BARE_PLURAL_LABEL = /label=\{?"(?:تذاكر|كورسات|طلاب|واجبات|رسائل|طلبات|مستخدمون|مستخدمين|دروس|اشتراكات|محاضرات|تقييمات|شارات|نقاط)(?=["\s])/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(full);
  }
  return out;
}

const ALLOW = new Set(["lib/format.ts"]); // latinDigits: خريطة التحويل نفسها
// الشرطة مسموحة هنا لأنها جزء من regex/تنظيف بيانات، مش نص واجهة.
const DASH_ALLOW = new Set(["lib/nodeTitle.ts", "lib/schema-sync.ts"]);
const problems = [];
for (const file of walk(ROOT)) {
  const rel = file.slice(ROOT.length + 1);
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (EAST.test(line) && !ALLOW.has(rel)) problems.push(`${rel}:${i + 1} رقم عربي-هندي: ${line.trim().slice(0, 90)}`);
    if (NUM_THEN_DUAL.test(line)) problems.push(`${rel}:${i + 1} رقم مع مثنى: ${line.trim().slice(0, 90)}`);
    if (!ALLOW.has(rel) && NUM_JINEEH.test(line)) problems.push(`${rel}:${i + 1} رقم مع «جنيه»: استخدم poundsText()`);
    if (!ALLOW.has(rel) && SHORT_EGP.test(line)) problems.push(`${rel}:${i + 1} عملة مختصرة «ج»: استخدم poundsText()`);
    if (!ALLOW.has(rel) && ONE_SINGULAR.test(line)) problems.push(`${rel}:${i + 1} «1» قبل اسم مفرد: استخدم countPhrase()`);
    if (!ALLOW.has(rel) && BARE_PLURAL_LABEL.test(line)) problems.push(`${rel}:${i + 1} لابل جمع ثابت: استخدم agree()`);
    if (!ALLOW.has(rel) && JSX_NUM_SINGULAR.test(line)) problems.push(`${rel}:${i + 1} رقم ملزوق باسم مفرد: استخدم countN()`);
    if (!ALLOW.has(rel) && !/plainGrade|shortGrade|gradeBadge/.test(line) && RAW_GRADE_JSX.test(line)) problems.push(`${rel}:${i + 1} اسم صف خام: استخدم plainGrade()`);
    if (!ALLOW.has(rel) && /\b(grades|gradeList|gradeOptions|gradeRows)\b/.test(line) && !/plainGrade|shortGrade|gradeBadge/.test(line) && GRADE_OPTION.test(line)) problems.push(`${rel}:${i + 1} اسم صف خام في قائمة: استخدم plainGrade()`);
    if (!ALLOW.has(rel) && SHORT_GRADE.test(line)) problems.push(`${rel}:${i + 1} بادج صف بشكل تاني: استخدم gradeBadge()`);
    if (!ALLOW.has(rel) && !DASH_ALLOW.has(rel) && badDash(line)) problems.push(`${rel}:${i + 1} شرطة طويلة في النص: استخدم «،» أو نقطة`);
    if (COUNT_LINE.test(line) && !UNIT_ONE.test(line)) problems.push(`${rel}:${i + 1} عدّ من غير صيغة الواحد (unitOne): «1 طلب» مش «طلب واحد»`);
  });
}

// اختبار للحراس نفسهم: القاعدة لازم تمسك الحالتين (مثنى وجمع) وتسيب الصح.
const CASES = [
  ['label="تذاكر دعم مفتوحة" value={n}', true, "جمع ثابت"],
  ['label="نقاط" value={p}', true, "جمع ثابت"],
  ['label={agree(n, { one: "تذكرة", two: "تذكرتان", few: "تذاكر", many: "تذكرة" })}', false, "لابل متوافق"],
  ['label="كورساتي" value={n}', false, "كورساتي مش اسم معدود"],
];
const CASES7 = [
  ['<span><b>{data.notPassed}</b> امتحان مش متعدّي</span>', true, "رقم قبل اسم مفرد"],
  ['<span>{n} طالب مشترك</span>', true, "رقم عريان قبل اسم مفرد"],
  ['<span>{countN(n, "student")} مشترك</span>', false, "countN آمن"],
  ['<span>{course.title} · محاضرة</span>', false, "نص مش رقم"],
];
for (const [sample, shouldMatch, name] of CASES7) {
  if (JSX_NUM_SINGULAR.test(sample) !== shouldMatch) {
    console.error(`اختبار الحارس فشل (7): ${name} — ${sample}`);
    process.exit(1);
  }
}
const CASES8 = [
  ['<span>{b.system_name} — {b.grade_name}</span>', true, "صف خام في JSX"],
  ['<td>{plainGrade(c.grade_name) || "—"}</td>', false, "plainGrade آمن"],
  ['{grades.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}', true, "صف خام في قائمة"],
  ['{subjects.map((s) => <option key={s.id}>{s.name_ar}</option>)}', false, "مادة مش صف"],
];
for (const [sample, shouldMatch, name] of CASES8) {
  const hit = (!/plainGrade|shortGrade|gradeBadge/.test(sample) && RAW_GRADE_JSX.test(sample)) ||
              (/\b(grades|gradeList|gradeOptions|gradeRows)\b/.test(sample) && !/plainGrade|shortGrade|gradeBadge/.test(sample) && GRADE_OPTION.test(sample));
  if (hit !== shouldMatch) {
    console.error(`اختبار الحارس فشل (8): ${name} — ${sample}`);
    process.exit(1);
  }
}
const CASES9 = [
  ['<span className="ccard-grade">{shortGrade(course.grade_name)}</span>', true, "شكل تاني"],
  ['<span className="ccard-grade">{gradeBadge(course.grade_name)}</span>', false, "gradeBadge آمن"],
];
for (const [sample, shouldMatch, name] of CASES9) {
  if (SHORT_GRADE.test(sample) !== shouldMatch) {
    console.error(`اختبار الحارس فشل (9): ${name} — ${sample}`);
    process.exit(1);
  }
}
const CASES10 = [
  ['<span>مسودة — مش ظاهر للطلاب</span>', true, "شرطة في نص"],
  ['<td>{x ?? "—"}</td>', false, "قيمة فاضية"],
  ['<option value="">—</option>', false, "خيار فاضي"],
  ['<span>مسودة، مش ظاهر للطلاب</span>', false, "فاصلة عربية"],
];
for (const [sample, shouldMatch, name] of CASES10) {
  if (badDash(sample) !== shouldMatch) {
    console.error(`اختبار الحارس فشل (10): ${name} — ${sample}`);
    process.exit(1);
  }
}
for (const [sample, shouldMatch, name] of CASES) {
  if (BARE_PLURAL_LABEL.test(sample) !== shouldMatch) {
    console.error(`اختبار الحارس فشل: ${name} — ${sample}`);
    process.exit(1);
  }
}

if (problems.length) {
  console.error("لاقيت نص عربي مخالف للقواعد:");
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log("تمام: مفيش أرقام عربية-هندية ولا رقم ملزوق بمثنى.");
