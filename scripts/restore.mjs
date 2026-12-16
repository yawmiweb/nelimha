// بيعيد بناء القاعدة المحلية من نسخة Turso السحابية عند كل تشغيل،
// لأن قرص الاستضافة المجانية مؤقت وبيتبني من جديد مع كل نشر.
import Database from "libsql";

const url = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const token = process.env.TURSO_AUTH_TOKEN;

function valueOf(cell) {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer") return Number(cell.value);
  if (cell.type === "float") return Number(cell.value);
  if (cell.type === "blob") return Buffer.from(cell.base64 ?? "", "base64");
  return cell.value;
}

export async function restoreFromRemote(dbPath) {
  if (!url || !token || process.env.TURSO_ENABLED === "0") return { skipped: true };
  const conn = new Database(dbPath);
  const tables = conn
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`)
    .all()
    .map((r) => r.name);
  if (!tables.length) { conn.close(); return { skipped: true }; }

  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [
        ...tables.map((t) => ({ type: "execute", stmt: { sql: `SELECT * FROM "${t}"` } })),
        { type: "close" },
      ],
    }),
  });
  if (!res.ok) {
    conn.close();
    throw new Error(`turso pipeline ${res.status}`);
  }
  const data = await res.json();
  const results = (data.results ?? []).slice(0, tables.length);

  conn.pragma("foreign_keys = OFF");
  let total = 0;
  for (let i = 0; i < tables.length; i++) {
    const table = tables[i];
    const result = results[i]?.response?.result;
    const cols = (result?.cols ?? []).map((c) => c.name);
    const rows = result?.rows ?? [];
    if (!cols.length) continue;
    conn.prepare(`DELETE FROM "${table}"`).run();
    const insert = conn.prepare(
      `INSERT OR REPLACE INTO "${table}" (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${cols.map(() => "?").join(",")})`
    );
    for (const row of rows) {
      insert.run(cols.map((_, ci) => valueOf(row[ci])));
      total += 1;
    }
  }
  conn.pragma("foreign_keys = ON");
  const users = conn.prepare("SELECT count(*) AS c FROM users").get()?.c ?? 0;
  conn.close();
  return { tables: tables.length, rows: total, users };
}
