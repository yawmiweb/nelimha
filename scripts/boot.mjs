// يجهّز قاعدة البيانات والبيانات التجريبية عند التشغيل (يعمل على أي مستضيف بحاوية).
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import Database from "better-sqlite3";

const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
fs.mkdirSync(process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads"), { recursive: true });

function hasUsers() {
  try {
    const conn = new Database(dbPath, { readonly: true });
    const row = conn.prepare("SELECT count(*) AS c FROM users").get();
    conn.close();
    return !!(row && Number(row.c) > 0);
  } catch {
    return false;
  }
}

if (hasUsers()) {
  console.log("[boot] database ready:", dbPath);
} else {
  console.log("[boot] creating database + demo data:", dbPath);
  execSync("npx --yes tsx scripts/seed.ts", { stdio: "inherit", env: process.env });
  if (!hasUsers()) {
    console.error("[boot] seed finished but no users found — aborting so the failure is visible");
    process.exit(1);
  }
  console.log("[boot] seed complete:", dbPath);
}
