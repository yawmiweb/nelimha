// مسح بيانات الديمو من قاعدة البيانات قبل الإطلاق.
//   npm run db:purge-demo            → فحص بس (مكتوب إيه لسه is_demo)
//   npm run db:purge-demo -- --apply → مسح فعلي
// بيشتغل على Turso لو TURSO_DATABASE_URL و TURSO_AUTH_TOKEN مضبوطين،
// وعلى قاعدة الملف المحلي غير كده. الشكل (الأعمدة) بيتقري من صورة القاعدة.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const APPLY = process.argv.includes("--apply");
const imagePath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");
if (!fs.existsSync(imagePath)) { console.error("[purge-demo] مفيش قاعدة عند", imagePath); process.exit(1); }
const Database = require("libsql");
const image = new Database(imagePath, { readonly: true });

const url = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const token = process.env.TURSO_AUTH_TOKEN ?? "";
const remote = Boolean(url && token);

async function remoteRun(statements) {
  const body = JSON.stringify({
    requests: [...statements.map((sql) => ({ type: "execute", stmt: { sql } })), { type: "close" }],
  });
  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body,
  });
  if (!res.ok) throw new Error(`pipeline ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  for (const item of data.results ?? []) if (item?.type === "error") throw new Error(item.error?.message ?? "turso error");
  return data;
}
async function remoteRows(sql) {
  const data = await remoteRun([sql]);
  const r = data.results?.[0]?.response?.result;
  return (r?.rows ?? []).map((row) => row.map((c) => c.value));
}
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

const tables = image
  .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_fts%'`)
  .all()
  .map((r) => r.name);
const colsOf = (t) => image.prepare(`PRAGMA table_info("${t}")`).all().map((c) => c.name);


// حسابات الديمو المزروعة معروفة في src/lib/seed-demo.ts، وبنقراها من هناك
// عشان ما يبقاش فيه لستة تانية تفرّق عنها.
function seedDemoUserIds() {
  try {
    const src = fs.readFileSync(path.join(process.cwd(), "src", "lib", "seed-demo.ts"), "utf8");
    const m = src.match(/DEMO_USER_IDS\s*=\s*\[([^\]]*)\]/);
    if (!m) return [];
    return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  } catch { return []; }
}

const hasCol = (t, c) => colsOf(t).includes(c);
const demoUsers = [...new Set([
  ...(hasCol("users", "is_demo") ? image.prepare("SELECT id FROM users WHERE is_demo = 1").all().map((r) => r.id) : []),
  ...seedDemoUserIds(),
])];
const demoCourses = hasCol("courses", "is_demo")
  ? image.prepare("SELECT id FROM courses WHERE is_demo = 1").all().map((r) => r.id) : [];
const USER_COLS = ["user_id", "student_user_id", "teacher_user_id", "owner_user_id", "actor_user_id", "granted_by", "reviewed_by", "paid_by", "created_by", "author_user_id", "freelancer_id", "freelancer_user_id"];
const inList = (ids) => (ids.length ? `(${ids.map(q).join(",")})` : "(NULL)");

// شرط «الصف ده ديمو» لكل جدول على حسب أعمدته
function demoWhere(t) {
  const cols = colsOf(t);
  const parts = [];
  if (cols.includes("is_demo")) parts.push("is_demo = 1");
  for (const c of USER_COLS) if (cols.includes(c) && demoUsers.length) parts.push(`${c} IN ${inList(demoUsers)}`);
  for (const c of ["course_id"]) if (cols.includes(c) && demoCourses.length) parts.push(`${c} IN ${inList(demoCourses)}`);
  return parts.length ? parts.join(" OR ") : null;
}

const rowsOf = async (sql) => (remote ? (await remoteRows(sql)).map((r) => r[0]) : image.prepare(sql).all().map((r) => Object.values(r)[0]));
const exec = async (sql) => (remote ? remoteRun([sql]) : image.prepare(sql).run());

console.log(remote ? `[purge-demo] التarget: Turso` : `[purge-demo] التarget: ${imagePath}`);
let found = 0;
const hits = [];
for (const t of tables) {
  const w = demoWhere(t);
  if (!w) continue;
  const n = Number((await rowsOf(`SELECT count(*) FROM "${t}" WHERE ${w}`))[0] ?? 0);
  if (n > 0) { hits.push([t, n]); found += n; }
}
if (!found) {
  console.log("[purge-demo] نضيف: مفيش أي صف ديمو في القاعدة.");
  process.exit(0);
}
for (const [t, n] of hits) console.log(`[purge-demo] ${t}: ${n}`);
if (!APPLY) {
  console.log(`[purge-demo] إجمالي ${found} صف ديمو. للمسح: npm run db:purge-demo -- --apply`);
  process.exit(0);
}
// المسح: بنلف على الجداول أكتر من مرة لأن ترتيب المفاتيح مش مضمون
let pass = 0, removed = 0;
while (pass < 6) {
  pass++;
  let touched = 0;
  for (const t of tables) {
    const w = demoWhere(t);
    if (!w) continue;
    try {
      const n = Number((await rowsOf(`SELECT count(*) FROM "${t}" WHERE ${w}`))[0] ?? 0);
      if (!n) continue;
      await exec(`DELETE FROM "${t}" WHERE ${w}`);
      touched += n; removed += n;
    } catch (e) {
      console.log(`[purge-demo] ${t}: لسه متعطّل (${String(e?.message ?? e).slice(0, 60)})`);
    }
  }
  if (!touched) break;
}
console.log(`[purge-demo] اتشال ${removed} صف.`);
let left = 0;
for (const t of tables) {
  const w = demoWhere(t);
  if (!w) continue;
  left += Number((await rowsOf(`SELECT count(*) FROM "${t}" WHERE ${w}`))[0] ?? 0);
}
console.log(left ? `[purge-demo] تحذير: فاضل ${left} صف ديمو.` : "[purge-demo] تمام: القاعدة نضيفة من الديمو.");
process.exit(left ? 1 : 0);
