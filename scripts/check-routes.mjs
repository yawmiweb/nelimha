/**
 * حارس اللينكات الداخلية: أي رابط /app/... أو /courses/... مكتوب في الكود
 * لازم يكون له مسار حقيقي في app/ — عشان مفيش زرار بيفتح صفحة مش موجودة.
 */
import fs from "node:fs";
import path from "node:path";

const APP = "src/app";
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".tsx")) files.push(p);
  }
})("src");

// كل المسارات المتاحة من مجلد app
const routes = [];
(function walk(dir, segs) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) walk(path.join(dir, e.name), [...segs, e.name]);
    else if (e.name === "page.tsx" || e.name === "route.ts") {
      // مجموعات التوجيه (auth) مش جزء من المسار
      const clean = segs.filter((x) => !x.startsWith("("));
      routes.push("/" + clean.join("/"));
    }
  }
})("src/app", []);

const normalize = (r) => r.replace(/\/$/, "") || "/";

/** هل المسار ده موجود؟ المقاطع الديناميكية [x] بتقبل أي قيمة. */
function exists(href) {
  const clean = href.split("?")[0].split("#")[0];
  if (!clean.startsWith("/")) return true;
  const parts = clean.split("/").filter(Boolean);
  return routes.some((r) => {
    const rp = r.split("/").filter(Boolean);
    if (rp.length !== parts.length) return false;
    return rp.every((seg, i) => (seg.startsWith("[") && seg.endsWith("]")) || seg === parts[i]);
  });
}

const problems = [];
const seen = new Set();
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  // href="/x" و href={`/x/${y}`}
  // أي نص أو قالب بيبدأ بمسار داخلي، مش بس href= — عشان المسارات المبنية في متغير متفلتة.
  const matches = [...src.matchAll(/(?:href=(?:"|\{`)|["'`])(\/(?:app|courses|login|signup|teachers|support|dashboard)\b[^"'`\s${}]*)/g)];
  for (const m of matches) {
    let href = m[1].split("?")[0].split("#")[0];
    // مسار بينتهي بـ/ معناه إن معرّف بيتضاف بعده في الكود — مش لينك كامل.
    if (href.endsWith("/")) continue;
    // متغيرات داخل القالب بتتحول لمقطع ديناميكي
    href = href.replace(/\$\{[^}]+\}/g, "X");
    if (!href.startsWith("/")) continue;
    const key = `${file}|${href}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (href.includes("X")) {
      // لو فيه متغير: لازم يوجد مسار بنفس عدد المقاطع وفيه مقطع ديناميكي مكانه
      const parts = href.split("/").filter(Boolean);
      const ok = routes.some((r) => {
        const rp = r.split("/").filter(Boolean);
        if (rp.length !== parts.length) return false;
        return rp.every((seg, i) => parts[i] === "X" ? seg.startsWith("[") : (seg.startsWith("[") || seg === parts[i]));
      });
      if (!ok) problems.push(`${file}: ${href}`);
      continue;
    }
    if (!exists(href)) problems.push(`${file}: ${href}`);
  }
}

if (problems.length) {
  console.error("لينكات داخلية بتروح لمسارات مش موجودة:");
  for (const p of [...new Set(problems)]) console.error("  -", p);
  process.exit(1);
}
console.log(`تمام: كل اللينكات الداخلية ليها مسار (${routes.length} مسار).`);
