/**
 * حارس الطبقات فوق الصفحة: أي شيت/مودال/دراور/لايت‑بوكس لازم يترندر في body
 * (عن طريق Overlay المشترك أو createPortal)، مش جوّه كارت — عشان transform الأب
 * بيكسّر position: fixed والطبقة تتقفل جوه الكارت.
 */
import fs from "node:fs";
import path from "node:path";

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".tsx")) files.push(p);
  }
})("src");

// علامات إن الملف بيرسم طبقة فوق الصفحة
const OVERLAY_MARKS = [/className="[^"]*sheet-scrim/, /className="[^"]*fullscreen-img/, /aria-modal="true"/, /className="[^"]*lightbox/, /className="[^"]*modal-/];
// الملفات المسموح لها ترسم الطبقة بنفسها (المصدر المشترك)
const ALLOW = new Set([
  "src/components/Overlay.tsx",
  "src/components/ImagePreview.tsx",
]);

const problems = [];
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const draws = OVERLAY_MARKS.some((re) => re.test(src));
  if (!draws) continue;
  if (ALLOW.has(file)) continue;
  const portaled = src.includes("createPortal") || /from "\.\/Overlay"|from "@\/components\/Overlay"/.test(src);
  if (!portaled) problems.push(file);
}

if (problems.length) {
  console.error("طبقات بتترندر جوّه الصفحة من غير portal (هتتقفل جوه الكارت لو الأب عنده transform):");
  for (const p of problems) console.error("  -", p);
  console.error("الحل: استخدم Overlay المشترك أو createPortal(document.body).");
  process.exit(1);
}
console.log("تمام: كل الطبقات فوق الصفحة بتترندر في body.");
