// يجهّز قاعدة البيانات والبيانات التجريبية عند التشغيل (يعمل على أي مستضيف بحاوية).
// لو Turso مضبوط، بنقرأ آخر نسخة من السحابة الأول، فالداتا بتفضل بعد أي إعادة نشر.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";
import Database from "libsql";

const syncUrl = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
const remote = Boolean(syncUrl && authToken);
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

const forceSeed = process.env.FORCE_SEED === "1" && !remote;
let conn = open();
const ready = !forceSeed && hasUsers(conn);
conn.close();

if (ready) {
  console.log("[boot] database ready:", dbPath, remote ? "(turso)" : "(local)");
} else {
  if (remote) {
    console.error("[boot] the hosted database is empty. Refusing to seed it from the container: import a seeded SQLite file into Turso instead (see the review log).");
    process.exit(1);
  }
  console.log("[boot] creating database + demo data:", dbPath);
  execSync("npx --yes tsx scripts/seed.ts", { stdio: "inherit", env: { ...process.env, TURSO_SEEDING: "1" } });
  conn = open();
  const seeded = hasUsers(conn);
  conn.close();
  if (!seeded) {
    console.error("[boot] seed finished but no users found — aborting so the failure is visible");
    process.exit(1);
  }
  console.log("[boot] seed complete:", dbPath);
}
