// يرفع البذور من ملف قاعدة البيانات الموجود في الصورة إلى Turso دفعة واحدة.
// السبب: تنفيذ سكربت البذور بيتبعت كطلب HTTP لكل جملة، فبياخد دقايق طويلة
// على قاعدة مستضافة، والخدمة بتفشل في فتح البورت قبل ما يخلص.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Database = require("libsql");

const url = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const token = process.env.TURSO_AUTH_TOKEN ?? "";
const DRY = process.argv.includes("--dry");
if (!url || !token) {
  if (!DRY) {
    console.error("[push-seed] missing TURSO_DATABASE_URL / TURSO_AUTH_TOKEN");
    process.exit(1);
  }
}

const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");
if (!fs.existsSync(dbPath)) {
  console.error("[push-seed] no local database at", dbPath);
  process.exit(1);
}

const local = new Database(dbPath, { readonly: true });

function quote(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  if (v instanceof Uint8Array) return `X'${Buffer.from(v).toString("hex")}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

async function send(statements) {
  const body = JSON.stringify({
    requests: [
      ...statements.map((sql) => ({ type: "execute", stmt: { sql } })),
      { type: "close" },
    ],
  });
  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body,
  });
  if (!res.ok) throw new Error(`pipeline ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  for (const item of data.results ?? []) {
    if (item?.type === "error") throw new Error(item.error?.message ?? "turso error");
  }
}

const tables = local
  .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_fts%'`)
  .all()
  .map((r) => r.name);

// حسابات الديمو ما تطلعش على قاعدة اللايف خالص: البذر بيرفع الشكل والبيانات
// الأساسية بس. لو المفتاح SEED_DEMO=1 (تطوير) بيترفع كل حاجه زي الأول.
const KEEP_DEMO = process.env.SEED_DEMO === "1";
const demoUsers = new Set([
  ...local.prepare("SELECT id FROM users WHERE is_demo = 1").all().map((r) => r.id),
  ...seedDemoUserIds(),
]);
const courseCols = local.prepare('PRAGMA table_info("courses")').all().map((c) => c.name);
const demoCourses = new Set(
  courseCols.includes("is_demo") ? local.prepare("SELECT id FROM courses WHERE is_demo = 1").all().map((r) => r.id) : []
);
const USER_COLS = ["user_id", "student_user_id", "teacher_user_id", "owner_user_id", "actor_user_id", "granted_by", "reviewed_by", "paid_by", "created_by", "author_user_id", "freelancer_id", "freelancer_user_id"];
const COURSE_COLS = ["course_id"];
function isDemoRow(row) {
  if (row.is_demo === 1) return true;
  for (const c of USER_COLS) if (c in row && row[c] && demoUsers.has(row[c])) return true;
  for (const c of COURSE_COLS) if (c in row && row[c] && demoCourses.has(row[c])) return true;
  return false;
}
if (KEEP_DEMO) console.log(`[push-seed] SEED_DEMO=1: الحسابات التجريبية هتترفع (تطوير)`);
else console.log(`[push-seed] وضع الإطلاق: ${demoUsers.size} حساب ديمو و${demoCourses.size} كورس ديمو مش هيتنقلوا`);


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

let total = 0;
let skipped = 0;
for (const t of tables) {
  const allRows = local.prepare(`SELECT * FROM "${t}"`).all();
  if (!allRows.length) continue;
  const rows = KEEP_DEMO ? allRows : allRows.filter((r) => !isDemoRow(r));
  if (!KEEP_DEMO && rows.length !== allRows.length) skipped += allRows.length - rows.length;
  if (!rows.length) { console.log(`[push-seed] ${t}: 0 من ${allRows.length} (كله ديمو)`); continue; }
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(",");
  if (DRY) { console.log(`[push-seed] ${t}: هيرفع ${rows.length} من ${allRows.length}`); total += rows.length; continue; }
  let batch = [];
  for (const row of rows) {
    batch.push(`INSERT OR REPLACE INTO "${t}" (${colList}) VALUES (${cols.map((c) => quote(row[c])).join(",")})`);
    if (batch.length >= 80) { await send(batch); total += batch.length; batch = []; }
  }
  if (batch.length) { await send(batch); total += batch.length; }
  console.log(`[push-seed] ${t}: ${rows.length}${rows.length !== allRows.length ? " من " + allRows.length : ""}`);
}
local.close();
if (DRY) { console.log(`[push-seed] معاينة: ${total} صف هيتنقل، ${skipped} صف ديمو هيتخطى`); process.exit(0); }
console.log(`[push-seed] done, ${total} rows${skipped ? `، اتخطى ${skipped} صف ديمو` : ""}`);
