/**
 * أول حساب إدارة على قاعدة نضيفة.
 *   npm run db:create-admin
 *   npm run db:create-admin -- --phone 01000000099 --password "..." --name "اسم"
 * الباسورد مش بيتطبع ولا بيتسجل في أي مكان. لو فيه أدمن موجود الأمر بيرفض
 * إلا لو اتمرر --force (وقتها بيضيف أدمن تاني مش بيعدّل القديم).
 * متغيرات بديلة: ADMIN_PHONE / ADMIN_PASSWORD / ADMIN_NAME.
 */
import { get, run, id, nowIso } from "../src/lib/db.ts";
import { hashPassword } from "../src/lib/password.ts";
import { audit } from "../src/lib/system.ts";
import { ADMIN_IDENTITY } from "../src/brand/config.ts";
import readline from "node:readline";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? "") : "";
};
const has = (name: string) => args.includes(`--${name}`);

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // إخفاء المكتوب: بنكتب سطر فاضي مكان الحروف
      (rl as any)._writeToOutput = (s: string) => { if (s.includes("\n")) (rl as any).output.write(s); };
    }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write("\n"); resolve(answer.trim()); });
  });
}

function normalizePhone(raw: string) {
  const digits = raw.replace(/[^\d]/g, "");
  if (/^01\d{9}$/.test(digits)) return digits;
  if (/^201\d{9}$/.test(digits)) return "0" + digits.slice(2);
  if (/^1\d{9}$/.test(digits)) return "0" + digits;
  return "";
}

async function main() {
  const admins = Number(get<any>(`SELECT COUNT(*) c FROM user_roles WHERE role = 'admin'`)?.c ?? 0);
  if (admins > 0 && !has("force")) {
    console.error(`فيه ${admins} حساب إدارة موجود بالفعل. الأمر مش هيضيف تاني. لو متأكد: زوّد --force`);
    process.exit(1);
  }

  const phoneRaw = flag("phone") || process.env.ADMIN_PHONE || (await ask("رقم الموبايل: "));
  const phone = normalizePhone(phoneRaw);
  if (!phone) { console.error("الرقم مش صحيح. اكتبه 11 رقم يبدأ بـ 01."); process.exit(1); }
  if (get<any>(`SELECT id FROM users WHERE phone = ?`, phone)) {
    console.error("الرقم ده متسجل بحساب تاني. اختار رقم تاني.");
    process.exit(1);
  }

  const password = flag("password") || process.env.ADMIN_PASSWORD || (await ask("الباسورد (8 حروف على الأقل): ", true));
  if (!password || password.length < 8) { console.error("الباسورد لازم 8 حروف على الأقل."); process.exit(1); }
  const name = flag("name") || process.env.ADMIN_NAME || (await ask(`الاسم [${ADMIN_IDENTITY.name}]: `)) || ADMIN_IDENTITY.name;

  const userId = id("usr");
  const now = nowIso();
  run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, phone_verified_at, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    userId, phone, null, hashPassword(password), name, "active", now, now);
  run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?,?,?,?)`,
    userId, "admin", "global", null, now);
  audit(userId, "user.create_admin", "user", userId, { phone, via: "db:create-admin" });
  console.log(`تمام. اتعمل حساب إدارة: ${name} — ${phone} (${userId})`);
  console.log("ادخل بيه من /login، وغيّر الباسورد من الإعدادات لو حبيت.");
  process.exit(0);
}

main().catch((e) => { console.error("فشل:", String((e as any)?.message ?? e)); process.exit(1); });
