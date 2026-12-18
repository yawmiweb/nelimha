/**
 * حارس سجل التدقيق: كل تسمية عربية، وكل عملية مستخدمة في الكود لها تسمية.
 */
import fs from "node:fs";
import path from "node:path";
import { ACTION_LABELS } from "../src/lib/audit-labels.ts";

let failed = 0;
// أسماء صيغ الملفات مسموحة كأسماء أعلام (PDF)، وأي حاجة تانية لازم تكون عربي.
const ALLOW_LATIN = /PDF/g;
const bad = Object.entries(ACTION_LABELS).filter(([, v]) => /[A-Za-z]/.test(v.replace(ALLOW_LATIN, "")));
if (bad.length) {
  console.log("تسميات فيها حروف لاتينية:");
  for (const [k, v] of bad) console.log(`  ${k} → «${v}»`);
  failed += bad.length;
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const used = new Set<string>();
for (const f of walk("src")) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/audit\(([\s\S]{0,160}?)\)/g)) {
    const inner = m[1];
    for (const a of inner.matchAll(/["`]([a-z_]+\.[a-z_]+)["`]/g)) used.add(a[1]);
    for (const a of inner.matchAll(/`([a-z_]+)\.\$\{/g)) used.add(a[1] + ".dynamic");
  }
}
const missing = [...used].filter((a) => {
  if (ACTION_LABELS[a]) return false;
  // عملية بجزء متغيّر (verification.${decision}) — المطلوب إن كل قيمها المعروفة متسمّاة
  if (a.endsWith(".dynamic")) {
    const prefix = a.slice(0, -".dynamic".length) + ".";
    return !Object.keys(ACTION_LABELS).some((k) => k.startsWith(prefix));
  }
  return true;
});
if (missing.length) {
  console.log("عمليات مستخدمة من غير تسمية عربية:");
  for (const a of missing) console.log("  " + a);
  failed += missing.length;
}

if (failed) { console.log(`\nفشل ${failed}`); process.exit(1); }
console.log(`تمام: ${Object.keys(ACTION_LABELS).length} تسمية كلها عربية، و${used.size} عملية مستخدمة كلها متسمّاة.`);
