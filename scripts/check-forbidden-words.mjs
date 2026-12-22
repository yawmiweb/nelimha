#!/usr/bin/env node
/**
 * حارس: كلمات ممنوعة في واجهة المستخدم. «دومين» اتشال من الموديل كله
 * (الميزة بقت أولوية ظهور في البحث)، فأي ظهور تاني للمصطلح يفشّل البيلد.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "src";
const FORBIDDEN = ["دومين", "الدومين", "domain name"];
// قيم داخلية إنجليزي (enum) ممنوع تظهر كنص في الواجهة زي ما هي.
const ENUM_WORDS = ["storage", "primary", "accent", "danger", "domain", "theme", "verify", "whatsapp", "search"];
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx|ts)$/.test(e.name)) files.push(p);
  }
})(ROOT);

const hits = [];
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  src.split("\n").forEach((line, i) => {
    for (const w of FORBIDDEN) {
      if (line.includes(w)) hits.push(`${f}:${i + 1} «${w}» → ${line.trim().slice(0, 90)}`);
    }
    // قيمة إنجليزي بتتعرض كنص JSX: <option ...>{storage}</option> أو >storage<
    const bare = line.trim();
    for (const w of ENUM_WORDS) {
      if (new RegExp(`>\\s*${w}\\s*<`).test(bare)) {
        hits.push(`${f}:${i + 1} قيمة داخلية إنجليزي ظاهرة: «${w}» → ${bare.slice(0, 90)}`);
      }
    }
  });
}
// معرّف داخلي (usr_…) جوه نص عربي = بيظهر للمستخدم.
for (const f of files) {
  const lines = fs.readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    // المعرّف بيتحوّل لنص عربي لما يتحط جوه ${} في نص فيه عربي.
    if (/[\u0600-\u06FF]/.test(line) && /\$\{[^}]*usr_/i.test(line) && !/^\s*(\/\/|\*)/.test(line)) {
      hits.push(`${f}:${i + 1} معرّف داخلي جوه نص عربي → ${line.trim().slice(0, 90)}`);
    }
  });
}

// input ملف خام لازم يكون مخفي بصريًا، وإلا المتصفح بيطبع «Choose File» إنجليزي.
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    if (!/type="file"/.test(line)) return;
    const window = lines.slice(Math.max(0, i - 6), i + 7).join(" ");
    if (!/sr-only|display: "none"|filepick-input/.test(window)) {
      hits.push(`${f}:${i + 1} input ملف ظاهر من غير sr-only → ${line.trim().slice(0, 90)}`);
    }
  });
}

// input تاريخ/وقت خام = المتصفح بيطبع mm/dd/yyyy إنجليزي.
for (const f of files) {
  const lines = fs.readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (/type="(date|datetime-local|time)"/.test(line) && !/^\s*(\/\/|\*)/.test(line)) {
      hits.push(`${f}:${i + 1} input تاريخ خام من المتصفح → ${line.trim().slice(0, 90)}`);
    }
  });
}

if (hits.length) {
  console.log("كلمة ممنوعة ظهرت في الواجهة:");
  for (const h of hits) console.log("  " + h);
  process.exit(1);
}
console.log("تمام: مفيش «دومين» في أي واجهة.");
