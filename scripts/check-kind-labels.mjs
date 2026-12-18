/**
 * حارس أسماء أنواع العناصر: كل اسم عربي، ومفيش نوعين مختلفين بنفس الاسم،
 * و«مجلد» للمجلد بس، وكل نوع في المحتوى له اسم.
 */
import fs from "node:fs";

const src = fs.readFileSync("src/lib/kinds.ts", "utf8");
const pairs = [...src.matchAll(/^\s{2}(\w+):\s*"([^"]+)",/gm)].map((m) => [m[1], m[2]]);
const problems = [];

if (pairs.length < 8) problems.push("قراءة أسماء الأنواع فشلت");

const byLabel = new Map();
for (const [type, label] of pairs) {
  if (/[A-Za-z]/.test(label)) problems.push(`«${label}» فيه حروف إنجليزية (${type})`);
  if (!/^[\u0600-\u06FF\s]+$/.test(label)) problems.push(`«${label}» مش عربي بالكامل (${type})`);
  const list = byLabel.get(label) ?? [];
  list.push(type);
  byLabel.set(label, list);
}

// أسماء مسموح تتشاركها أنواع متقاربة (نفس المعنى للمستخدم)
const SHARED_OK = new Set(["فيديو", "ملف"]);
for (const [label, types] of byLabel) {
  if (types.length > 1 && !SHARED_OK.has(label)) {
    problems.push(`الاسم «${label}» مستخدم لأنواع مختلفة: ${types.join("، ")}`);
  }
}
if ((byLabel.get("مجلد") ?? []).some((t) => t !== "folder")) problems.push("«مجلد» مستخدم لنوع مش مجلد");

// أنواع العناصر اللي بتيجي من الداتا لازم يكون ليها اسم
const DATA_TYPES = ["video_youtube", "video_file", "pdf", "image", "link", "assessment", "analysis_file", "announcement", "lecture", "section", "folder"];
for (const t of DATA_TYPES) {
  if (t === "assessment") continue; // بيتحدد من نوع التقييم
  if (!pairs.some(([type]) => type === t)) problems.push(`النوع ${t} مالوش اسم`);
}

if (problems.length) {
  console.error("أسماء أنواع العناصر فيها مشاكل:");
  for (const p of problems) console.error("  -", p);
  process.exit(1);
}
console.log(`تمام: ${pairs.length} نوع، أسماء عربية ومفيش تعارض.`);
