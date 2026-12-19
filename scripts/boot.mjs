// يجهّز قاعدة البيانات عند التشغيل.
// مع Turso مفيش ملف محلي دائم: كل حاجه بتتقرا وتتكتب على السحابة،
// فالبذر بيحصل مرة واحدة بس لو القاعدة السحابية فاضية.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const uploadDir = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const url = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const token = process.env.TURSO_AUTH_TOKEN ?? "";
const remote = Boolean(url && token);

async function countUsers() {
  const body = JSON.stringify({
    requests: [
      { type: "execute", stmt: { sql: "SELECT count(*) AS c FROM users" } },
      { type: "close" },
    ],
  });
  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body,
  });
  if (!res.ok) throw new Error(`pipeline ${res.status}`);
  const data = await res.json();
  const row = data.results?.[0]?.response?.result?.rows?.[0];
  return row ? Number(row[0].value ?? 0) : 0;
}

if (!remote) {
  const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  console.log("[boot] local database:", dbPath);
} else {
  let users = null;
  try {
    users = await countUsers();
  } catch (err) {
    // قاعدة البيانات مش موجودة أو الشبكة وقعت: مانمسحش حاجه. البذر بيحصل
    // بس لما نتأكد إن القاعدة شغالة وفاضية فعلًا.
    console.error("[boot] turso check failed, refusing to seed:", String(err?.message ?? err));
    process.exit(1);
  }
  if (users > 0) {
    console.log(`[boot] turso ready with ${users} users`);
  } else {
    console.log("[boot] turso is empty — pushing the schema and the base rows once");
    if (process.env.SEED_DEMO === "1") console.log("[boot] SEED_DEMO=1: حسابات الديمو هتترفع (تطوير بس)");
    else console.log("[boot] وضع الإطلاق: حسابات وبيانات الديمو مش هتترفع على القاعدة دي");
    execSync("node scripts/push-seed.mjs", { stdio: "inherit", env: process.env });
    const after = await countUsers().catch(() => 0);
    if (!after) {
      console.error("[boot] seed finished but turso still has no users");
      process.exit(1);
    }
    console.log(`[boot] seed complete: ${after} users on turso`);
  }
}
