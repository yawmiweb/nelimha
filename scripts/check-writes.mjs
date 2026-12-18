#!/usr/bin/env node
/**
 * حارس: أي كتابة على الداتابيز لازم تعدّي من run() (اللي بيصفّر كاش القراءة)
 * — مش من pipeline() مباشرة. الاستثناءات: طبقة الداتابيز نفسها والسكريبتات.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "src";
const ALLOW = new Set(["src/lib/db.ts", "src/lib/schema-sync.ts", "src/lib/seed-demo.ts"]);
const WRITE = /\bpipeline\(\s*\[\s*\{\s*sql:\s*[`"']\s*(?:INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|REPLACE)/i;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const bad = [];
for (const f of walk(ROOT)) {
  if (ALLOW.has(f)) continue;
  const src = fs.readFileSync(f, "utf8");
  if (WRITE.test(src)) bad.push(f);
}

if (bad.length) {
  console.log("في كتابة على الداتابيز من غير run() (كده كاش القراءة مش هيتصفّر):");
  for (const f of bad) console.log("  " + f);
  process.exit(1);
}
console.log("تمام: كل كتابة بتعدّي من run().");
