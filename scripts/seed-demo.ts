/**
 * بيانات الديمو وحساباته — بيتشغّل بأمر المالك: npm run db:seed-demo
 * قبل أي حذف بيسحب الصفوف ويكتبها في scripts/backup-academy-role.json.
 */
import fs from "node:fs";
import path from "node:path";
import { runSeedDemo } from "../src/lib/seed-demo.ts";

const backupPath = path.join(process.cwd(), "scripts", "backup-academy-role.json");
const backup: Record<string, any> = { startedAt: new Date().toISOString(), rows: {} };
console.log("== بيانات الديمو ==");
runSeedDemo(backup);
fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), "utf8");
console.log(`نسخة احتياطية: ${backupPath} (${backup.total ?? 0} صف اتمسح)`);
console.log("تمام: الديمو خلص.");
