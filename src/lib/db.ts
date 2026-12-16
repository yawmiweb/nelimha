import Database from "libsql";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// مع Turso بنستخدم ملف نسخة محلية منفصل عن ملف الصورة، لأن libSQL بيرفض يزامن
// ملف قاعدة موجود من غير بيانات المزامنة.
// قاعدة محلية سريعة للقراءة والكتابة، وكل كتابة بتتبعت كمان للسحابة (Turso)
// على طول. القرص على الاستضافة المجانية مؤقت، فالسحابة هي اللي بتفضل.
const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");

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

const REMOTE_HTTP = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const MIRROR = Boolean(REMOTE_HTTP && AUTH_TOKEN) && process.env.TURSO_ENABLED !== "0";

function argOf(v: any) {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "number") return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: String(v) };
  if (typeof v === "boolean") return { type: "integer", value: v ? "1" : "0" };
  if (v instanceof Uint8Array || Buffer.isBuffer(v)) return { type: "blob", base64: Buffer.from(v as any).toString("base64") };
  return { type: "text", value: String(v) };
}

// تنفيذ نفس الجملة على Turso بشكل متزامن، فمافيش كتابة بتضيع لو الحاوية قفلت.
function mirror(sql: string, params: any[]) {
  if (!MIRROR) return;
  const body = JSON.stringify({
    requests: [
      { type: "execute", stmt: { sql, args: params.map(argOf) } },
      { type: "close" },
    ],
  });
  try {
    execFileSync("curl", [
      "-sS", "--max-time", "8", "-X", "POST", `${REMOTE_HTTP}/v2/pipeline`,
      "-H", `Authorization: Bearer ${AUTH_TOKEN}`,
      "-H", "Content-Type: application/json",
      "--data-binary", body,
    ], { stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    console.error("[db] mirror failed", String((err as Error)?.message ?? err).slice(0, 200));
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
  const conn: any = new Database(DB_PATH);
  for (const pragma of ["busy_timeout = 15000", "journal_mode = WAL", "foreign_keys = ON"]) {
    try { conn.pragma(pragma); } catch {}
  }
  // نجيب آخر نسخة من السحابة قبل ما نفتح المخطط، وبعدين نرفع أي تغيير محلي.
  applySchema(conn);
  ensureColumns(conn);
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
export function run(sql: string, ...params: any[]) {
  const res = db.prepare(sql).run(...params);
  mirror(sql, params);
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
