import Database from "libsql";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// مع Turso بنستخدم ملف نسخة محلية منفصل عن ملف الصورة، لأن libSQL بيرفض يزامن
// ملف قاعدة موجود من غير بيانات المزامنة.
const REMOTE_DB_PATH = process.env.TURSO_LOCAL_PATH ?? path.join(os.tmpdir(), "nelimha-replica.db");
const DB_PATH = (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN && process.env.TURSO_ENABLED !== "0")
  ? REMOTE_DB_PATH
  : process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");

declare global {
  // eslint-disable-next-line no-var
  var __nelimha_db: any;
}

// قاعدة البيانات على Turso (libSQL): النسخة المحلية بتتزامن مع نسخة سحابية،
// فالداتا بتفضل موجودة بعد أي إعادة نشر على Render (اللي ماعندهاش قرص ثابت).
const SYNC_URL = process.env.TURSO_DATABASE_URL;
const AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;
const REMOTE = Boolean(SYNC_URL && AUTH_TOKEN) && process.env.TURSO_ENABLED !== "0";
// وقت البذر (seed) بنوقف المزامنة الدورية: الكتابة بتتبعت للسحابة على طول،
// والمزامنة المتوازية مع الكتابة بتعمل تعارض في الـ WAL.
const SEEDING = process.env.TURSO_SEEDING === "1";

function pullRemote(conn: any, where: string) {
  if (!REMOTE || SEEDING) return;
  try {
    conn.sync();
  } catch (err) {
    console.error(`[db] turso sync failed (${where})`, String((err as Error)?.message ?? err));
  }
}

function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// المخطط بيتنفّذ من كذا عملية في نفس الوقت وقت البناء، وده بيخلّي SQLite يرمي
// "database is locked". بنعيد المحاولة بهدوء بدل ما نبني صورة من غير build.
function applySchema(conn: any) {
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
function ensureColumns(conn: any) {
  const add = (table: string, column: string, type: string) => {
    try { conn.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`); } catch {}
  };
  add("users", "avatar_asset_id", "TEXT");
}

function openDb(): any {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const conn: any = new Database(
    DB_PATH,
    (REMOTE ? (SEEDING ? { syncUrl: SYNC_URL, authToken: AUTH_TOKEN } : { syncUrl: SYNC_URL, authToken: AUTH_TOKEN, syncPeriod: 30 }) : {}) as any
  );
  for (const pragma of ["busy_timeout = 15000", "journal_mode = WAL", "foreign_keys = ON"]) {
    try { conn.pragma(pragma); } catch {}
  }
  // نجيب آخر نسخة من السحابة قبل ما نفتح المخطط، وبعدين نرفع أي تغيير محلي.
  pullRemote(conn, "boot-before");
  applySchema(conn);
  ensureColumns(conn);
  pullRemote(conn, "boot-after");
  return conn;
}

export const db: any = global.__nelimha_db ?? openDb();
if (process.env.NODE_ENV !== "production") global.__nelimha_db = db;

export function all<T = any>(sql: string, ...params: any[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}
export function get<T = any>(sql: string, ...params: any[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}
let lastFlush = 0;
function flushRemote() {
  if (!REMOTE || SEEDING) return;
  const now = Date.now();
  if (now - lastFlush < 400) return; // مش بنعمل sync مع كل سطر
  lastFlush = now;
  try { db.sync(); } catch (err) { console.error("[db] flush failed", String((err as Error)?.message ?? err)); }
}

export function run(sql: string, ...params: any[]) {
  const res = db.prepare(sql).run(...params);
  flushRemote();
  return res;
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
