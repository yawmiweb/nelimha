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
if (!url || !token) {
  console.error("[push-seed] missing TURSO_DATABASE_URL / TURSO_AUTH_TOKEN");
  process.exit(1);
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

let total = 0;
for (const t of tables) {
  const rows = local.prepare(`SELECT * FROM "${t}"`).all();
  if (!rows.length) continue;
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(",");
  let batch = [];
  for (const row of rows) {
    batch.push(`INSERT OR REPLACE INTO "${t}" (${colList}) VALUES (${cols.map((c) => quote(row[c])).join(",")})`);
    if (batch.length >= 80) { await send(batch); total += batch.length; batch = []; }
  }
  if (batch.length) { await send(batch); total += batch.length; }
  console.log(`[push-seed] ${t}: ${rows.length}`);
}
local.close();
console.log(`[push-seed] done, ${total} rows`);
