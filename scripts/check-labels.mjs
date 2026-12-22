#!/usr/bin/env node
/**
 * حارس: أي قيمة إنجليزي (enum أو snake_case أو كلمة صغيرة) بتوصل للواجهة
 * جوه نص عربي لازم تفشّل البيلد. الصنف ده هو اللي خلّى «submit» تعدّي.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "src";
const ALLOW = new Set([
  "pdf", "png", "jpg", "jpeg", "webp", "mp4", "mp3", "zip", "docx", "xlsx",
  "http", "https", "www", "com", "eg", "html", "json", "csv", "api", "id",
  "url", "sms", "otp", "cv", "gpa", "q", "a", "b", "c", "d", "e", "px", "em",
  // أسماء متغيّرات قوالب الرسائل وأعمدة تقنية بتتعرض للمشرف بنصها
  "storage_key", "student_name", "teacher_name", "course_name", "behind_lectures",
]);
const AR = /[\u0600-\u06FF]/;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(tsx|ts)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** نصوص بتتعرض للمستخدم: نص JSX بين > و <، وقيم خصائص نصية شائعة. */
function shownStrings(src) {
  const found = [];
  const jsxText = src.match(/>[^<>{\n]{3,}</g) ?? [];
  for (const t of jsxText) {
    const v = t.slice(1, -1);
    if (/[=();"'`]/.test(v) || v.length > 60) continue; // ده كود مش نص
    found.push(v);
  }
  const props = src.match(/\b(?:title|sub|label|placeholder|description|note|message|text|hint|empty)="([^"]{2,})"/g) ?? [];
  for (const t of props) found.push(t.replace(/^\w+="|"$/g, ""));
  const literals = src.match(/"[^"\n]{2,120}"/g) ?? [];
  for (const t of literals) {
    const v = t.slice(1, -1);
    // تجاهل اللي مش نص عرض: مسارات، استعلامات، روابط، تعبيرات
    if (/[:/=()`$?<>]|\bSELECT\b|\bFROM\b|\bINSERT\b|\bWHERE\b|\bUPDATE\b|\bJOIN\b/.test(v)) continue;
    found.push(v);
  }
  return found;
}

/** تعبير بيتعرض في JSX بيرجّع حقل enum خام من غير خريطة ترجمة. */
const RAW_FIELD = />\s*\{([a-zA-Z_]\w*)\.(?:action|status|kind|type|role|state|decision|id|slug|token)\}\s*</g;

// صفحة الأدوات الإدارية بتعرض سجلات بأرقامها كنص — دي مادتها، مش واجهة مستخدم.
const ALLOW_FILES = new Set(["src/app/app/admin/oneoff/page.tsx"]);

const problems = [];
for (const file of walk(ROOT)) {
  const raw = fs.readFileSync(file, "utf8");
  const src = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  if (!ALLOW_FILES.has(file)) for (const m of src.match(RAW_FIELD) ?? []) problems.push([file, "تعبير JSX", m]);
  for (const s of shownStrings(src)) {
    if (!AR.test(s)) continue;
    if (s.includes("@")) continue; // بريد أو مثال بريد
    const words = s.match(/[A-Za-z][A-Za-z0-9_.]*/g) ?? [];
    for (const w of words) {
      const low = w.toLowerCase().replace(/\.+$/, "");
      if (ALLOW.has(low)) continue;
      if (/^[A-Z]/.test(w) && !w.includes("_") && !w.includes(".")) continue; // اسم علم أو اسم مكوّن
      if (w.includes("_") || w.includes(".")) { problems.push([file, s.trim(), w]); continue; }
      if (/^[a-z]{3,}$/.test(w)) problems.push([file, s.trim(), w]);
    }
  }
}

if (problems.length) {
  console.log("في قيم إنجليزي بتتعرض جوه نص عربي من غير ترجمة:");
  const seen = new Set();
  for (const [f, s, w] of problems) {
    const k = f + w;
    if (seen.has(k)) continue;
    seen.add(k);
    console.log(`  ${f}: «${w}» في: ${s.slice(0, 70)}`);
  }
  process.exit(1);
}
console.log("تمام: مفيش قيمة إنجليزي بتتعرض جوه نص عربي.");
