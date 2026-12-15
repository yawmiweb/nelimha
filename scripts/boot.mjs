// يجهّز قاعدة البيانات والبيانات التجريبية عند أول تشغيل (يعمل على أي مستضيف بحاوية).
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
fs.mkdirSync(process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads"), { recursive: true });

if (!fs.existsSync(dbPath)) {
  console.log("[boot] creating database + demo data:", dbPath);
  execSync("npx tsx scripts/seed.ts", { stdio: "inherit", env: process.env });
} else {
  console.log("[boot] database found:", dbPath);
}
