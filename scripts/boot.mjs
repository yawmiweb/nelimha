// يجهّز قاعدة البيانات والبيانات التجريبية عند التشغيل (يعمل على أي مستضيف بحاوية).
// لو Turso مضبوط، بنقرأ آخر نسخة من السحابة الأول، فالداتا بتفضل بعد أي إعادة نشر.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";
import Database from "libsql";
import { restoreFromRemote } from "./restore.mjs";

const syncUrl = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
const remote = Boolean(syncUrl && authToken) && process.env.TURSO_ENABLED !== "0";
const dbPath = remote
  ? (process.env.TURSO_LOCAL_PATH ?? path.join(os.tmpdir(), "nelimha-replica.db"))
  : (process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db"));
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
fs.mkdirSync(process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads"), { recursive: true });

function open() {
  const conn = new Database(dbPath, remote ? { syncUrl, authToken, syncPeriod: 30 } : {});
  if (remote) {
    try { conn.sync(); } catch (err) { console.error("[boot] sync failed:", String(err?.message ?? err)); }
  }
  return conn;
}

function hasUsers(conn) {
  try {
    const row = conn.prepare("SELECT count(*) AS c FROM users").get();
    return !!(row && Number(row.c) > 0);
  } catch {
    return false;
  }
}

// أول حاجه: نجيب البيانات من السحابة، لأن القاعدة المحلية بتتبني من جديد مع كل نشر.
try {
  const restored = await restoreFromRemote(dbPath);
  if (!restored.skipped) console.log("[boot] restored from turso:", JSON.stringify(restored));
} catch (err) {
  console.error("[boot] restore failed:", String(err?.message ?? err));
}

const forceSeed = process.env.FORCE_SEED === "1";
let conn = open();
const ready = !forceSeed && hasUsers(conn);
conn.close();

if (ready) {
  console.log("[boot] database ready:", dbPath, remote ? "(turso)" : "(local)");
} else {
  console.log("[boot] creating database + demo data:", dbPath);
  execSync("npx --yes tsx scripts/seed.ts", {
    stdio: "inherit",
    env: { ...process.env, TURSO_SEEDING: "1", ...(remote ? { SEED_FRESH: "1" } : {}) },
  });
  conn = open();
  const seeded = hasUsers(conn);
  conn.close();
  if (!seeded) {
    console.error("[boot] seed finished but no users found — aborting so the failure is visible");
    process.exit(1);
  }
  console.log("[boot] seed complete:", dbPath);
}
