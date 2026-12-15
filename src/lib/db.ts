import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");

declare global {
  // eslint-disable-next-line no-var
  var __nelimha_db: Database.Database | undefined;
}

function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// المخطط بيتنفّذ من كذا عملية في نفس الوقت وقت البناء، وده بيخلّي SQLite يرمي
// "database is locked". بنعيد المحاولة بهدوء بدل ما نبني صورة من غير build.
function applySchema(conn: Database.Database) {
  const schema = fs.readFileSync(path.join(process.cwd(), "src", "lib", "schema.sql"), "utf8");
  let attempt = 0;
  for (;;) {
    try {
      conn.exec(schema);
      return;
    } catch (err) {
      const msg = String((err as Error)?.message ?? "");
      const busy = /locked|busy/i.test(msg);
      if (!busy || attempt >= 30) throw err;
      attempt += 1;
      sleepSync(100 + attempt * 50);
      try {
        conn.pragma("busy_timeout = 15000");
      } catch {}
    }
  }
}

// أعمدة اتضافت بعد أول نسخة من المخطط — بنضيفها بهدوء لو مش موجودة.
function ensureColumns(conn: Database.Database) {
  const add = (table: string, column: string, type: string) => {
    try { conn.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`); } catch {}
  };
  add("users", "avatar_asset_id", "TEXT");
}

function openDb(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const conn = new Database(DB_PATH);
  conn.pragma("busy_timeout = 15000");
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  applySchema(conn);
  ensureColumns(conn);
  return conn;
}

export const db: Database.Database = global.__nelimha_db ?? openDb();
if (process.env.NODE_ENV !== "production") global.__nelimha_db = db;

export function all<T = any>(sql: string, ...params: any[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}
export function get<T = any>(sql: string, ...params: any[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}
export function run(sql: string, ...params: any[]) {
  return db.prepare(sql).run(...params);
}
export function tx<T>(fn: () => T): T {
  return db.transaction(fn)();
}
export function nowIso(): string {
  return new Date().toISOString();
}
export function id(prefix = ""): string {
  const raw = crypto.randomUUID().replace(/-/g, "");
  return prefix ? `${prefix}_${raw.slice(0, 22)}` : raw;
}
