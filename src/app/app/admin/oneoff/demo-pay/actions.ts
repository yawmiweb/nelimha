"use server";
import { redirect } from "next/navigation";
import { get, id, nowIso, run, tx } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { creditWallet, ensureWallet } from "@/lib/wallet";
import { requireRoles } from "@/lib/access";

import { DEMO_PAYER_MARK, DEMO_PAYER_PATH as P, DEMO_PAYER_PHONE } from "./const";

export async function createDemoPayerAction() {
  await requireRoles(["admin"], P);
  // مرة واحدة بس: لو العلامة موجودة، مفيش أي كتابة تانية.
  const done = get<any>(`SELECT value FROM app_settings WHERE key = ?`, DEMO_PAYER_MARK);
  if (done) redirect(`${P}?already=1`);
  const existing = get<any>(`SELECT id FROM users WHERE phone = ?`, DEMO_PAYER_PHONE);
  if (existing) redirect(`${P}?exists=1`);

  const userId = id("usr");
  tx(() => {
    run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, created_at) VALUES (?,?,?,?,?,?,?)`,
      userId, DEMO_PAYER_PHONE, null, hashPassword("Nelimha!2026"), "طالب تجريبي للدفع", "active", nowIso());
    run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?,?,?,?)`,
      userId, "student", "global", null, nowIso());
    run(`INSERT INTO student_profiles (user_id, status, submitted_at) VALUES (?,?,?)`, userId, "approved", nowIso());
    run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, DEMO_PAYER_MARK, `${userId}|${nowIso()}`);
  });
  ensureWallet(userId);
  creditWallet(userId, 50000, { note: "رصيد تجريبي لصفحة الاشتراك" });
  redirect(`${P}?done=1&uid=${userId}`);
}
