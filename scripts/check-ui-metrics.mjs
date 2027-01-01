#!/usr/bin/env node
/**
 * حارس مقاسات الواجهة (فحص ثابت على CSS):
 * - عناصر التحكم كلها بارتفاع من نفس المتغيرات (--ctl-sm/md/lg)، مش أرقام متفرقة.
 * - شارة العدد دايرة واحدة بتمركز حقيقي.
 * القياس الفعلي بالبكسل بيتعمل بسكربت scripts/measure-ui.js على الصفحات الحية.
 */
import { readFileSync } from "node:fs";

const css = readFileSync("src/app/globals.css", "utf8");
const problems = [];

const rule = (sel) => {
  const i = css.indexOf(sel + " {");
  if (i < 0) return "";
  return css.slice(i, css.indexOf("}", i) + 1);
};

for (const sel of [".btn", ".btn-sm", ".btn-lg", ".input, .select, .textarea"]) {
  const body = rule(sel);
  if (!body) { problems.push(`مفيش قاعدة ${sel}`); continue; }
  if (!/var\(--ctl-(sm|md|lg)\)/.test(body)) problems.push(`${sel} مش بياخد ارتفاعه من --ctl-*`);
  if (/min-height:\s*\d+px/.test(body)) problems.push(`${sel} فيه ارتفاع رقم ثابت — استخدم var(--ctl-*)`);
}

const df = rule(".datefield-btn");
if (df && !/var\(--ctl-md\)/.test(df)) problems.push(".datefield-btn مش بارتفاع الحقول الموحّد");

const sel = rule(".sel-btn");
if (sel && !/var\(--ctl-md\)/.test(sel)) problems.push(".sel-btn مش بارتفاع الحقول الموحّد");

// الصفحتين الجديدتين لازم يفضلوا على نفس المقاسات الموحّدة
import { readFileSync as rf } from "node:fs";
for (const p of ["src/app/app/admin/subscriptions/page.tsx", "src/app/app/admin/subscriptions/screens.tsx"]) {
  const src = rf(p, "utf8");
  if (!/className="form-grid"|grid-2|SubsScreens/.test(src)) problems.push(`${p}: الفورم مش على جريد موحّد`);
  if (/style=\{\{[^}]*height:\s*\d+/.test(src)) problems.push(`${p}: ارتفاع رقمي ثابت في الصفحة`);
}

const count = rule(".count");
if (!count) problems.push("مفيش قاعدة .count الموحّدة لشارة العدد");
else {
  for (const need of ["inline-flex", "align-items: center", "justify-content: center", "line-height: 1", "tabular-nums"]) {
    if (!count.includes(need)) problems.push(`.count ناقصها ${need}`);
  }
  if (!/min-width:\s*20px/.test(count) || !/height:\s*20px/.test(count)) problems.push(".count لازم تكون 20×20 على الأقل");
}

if (problems.length) {
  console.error("حارس المقاسات فشل:");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log("تمام: مقاسات عناصر التحكم وشارة العدد من مصدر واحد.");
