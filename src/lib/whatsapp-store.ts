/**
 * تخزين إعدادات واتساب لكل صاحب حساب (مدرس / أكاديمية / إدارة).
 * كل حاجة بتتخزن في قاعدة البيانات، فبتفضل موجودة بعد أي إعادة نشر.
 */
import { all, get, run, id, nowIso } from "@/lib/db";
import { decryptSecret, encryptSecret, last4 } from "@/lib/secrets";

export type OwnerKind = "teacher" | "academy" | "admin";

export interface WaConnectionRow {
  owner_user_id: string; owner_kind: string; phone: string | null;
  status: string; connected_at: string | null;
}
export interface WaTemplateRow {
  id: string; owner_user_id: string; key: string; title: string; body: string;
  audience: string; is_on: number; created_at: string; updated_at: string;
}
export interface WaAutomationRow {
  id: string; owner_user_id: string; course_id: string | null; trigger_key: string;
  timing: string | null; audience_filter: string | null; recipient: string;
  message_id: string | null; is_on: number; created_at: string;
}
export interface WaLogRow {
  id: string; owner_user_id: string; student_user_id: string; message_id: string | null;
  channel: string; body: string; status: string; sent_at: string; error: string | null;
}

export function getConnection(ownerId: string): WaConnectionRow | undefined {
  return get<WaConnectionRow>(`SELECT * FROM wa_connections WHERE owner_user_id = ?`, ownerId);
}

export function saveConnection(ownerId: string, kind: OwnerKind, phone: string) {
  const now = nowIso();
  const row = getConnection(ownerId);
  const clean = phone.replace(/[^\d+]/g, "");
  if (!row) {
    run(`INSERT INTO wa_connections (owner_user_id, owner_kind, phone, status, connected_at, created_at)
         VALUES (?,?,?,?,?,?)`, ownerId, kind, clean || null, "pending", null, now);
    return;
  }
  run(`UPDATE wa_connections SET phone = ?, owner_kind = ? WHERE owner_user_id = ?`, clean || null, kind, ownerId);
}

export function setConnectionStatus(ownerId: string, status: string) {
  run(`UPDATE wa_connections SET status = ?, connected_at = ? WHERE owner_user_id = ?`,
    status, status === "connected" ? nowIso() : null, ownerId);
}

export function listTemplates(ownerId: string): WaTemplateRow[] {
  return all<WaTemplateRow>(`SELECT * FROM wa_messages WHERE owner_user_id = ? ORDER BY created_at DESC`, ownerId);
}

export function upsertTemplate(ownerId: string, data: {
  id?: string; title: string; body: string; audience: string; key?: string;
}) {
  const now = nowIso();
  if (data.id) {
    const row = get<WaTemplateRow>(`SELECT * FROM wa_messages WHERE id = ? AND owner_user_id = ?`, data.id, ownerId);
    if (!row) return;
    run(`UPDATE wa_messages SET title = ?, body = ?, audience = ?, updated_at = ? WHERE id = ?`,
      data.title, data.body, data.audience, now, data.id);
    return;
  }
  run(`INSERT INTO wa_messages (id, owner_user_id, key, title, body, audience, is_on, created_at, updated_at)
       VALUES (?,?,?,?,?,?,1,?,?)`,
    id("wam"), ownerId, data.key || "custom", data.title, data.body, data.audience, now, now);
}

export function toggleTemplate(ownerId: string, templateId: string) {
  const row = get<WaTemplateRow>(`SELECT * FROM wa_messages WHERE id = ? AND owner_user_id = ?`, templateId, ownerId);
  if (!row) return;
  run(`UPDATE wa_messages SET is_on = ?, updated_at = ? WHERE id = ?`, row.is_on ? 0 : 1, nowIso(), templateId);
}

export function deleteTemplate(ownerId: string, templateId: string) {
  run(`DELETE FROM wa_automations WHERE message_id = ? AND owner_user_id = ?`, templateId, ownerId);
  run(`DELETE FROM wa_messages WHERE id = ? AND owner_user_id = ?`, templateId, ownerId);
}

export function listAutomations(ownerId: string): WaAutomationRow[] {
  return all<WaAutomationRow>(`SELECT * FROM wa_automations WHERE owner_user_id = ? ORDER BY created_at DESC`, ownerId);
}

export function upsertAutomation(ownerId: string, data: {
  triggerKey: string; timing: string; recipient: string; messageId: string;
  courseId?: string | null; audienceFilter?: string | null;
}) {
  run(`INSERT INTO wa_automations (id, owner_user_id, course_id, trigger_key, timing, audience_filter, recipient, message_id, is_on, created_at)
       VALUES (?,?,?,?,?,?,?,?,1,?)`,
    id("waa"), ownerId, data.courseId || null, data.triggerKey, data.timing || null,
    data.audienceFilter || null, data.recipient, data.messageId || null, nowIso());
}

export function toggleAutomation(ownerId: string, automationId: string) {
  const row = get<WaAutomationRow>(`SELECT * FROM wa_automations WHERE id = ? AND owner_user_id = ?`, automationId, ownerId);
  if (!row) return;
  run(`UPDATE wa_automations SET is_on = ? WHERE id = ?`, row.is_on ? 0 : 1, automationId);
}

export function deleteAutomation(ownerId: string, automationId: string) {
  run(`DELETE FROM wa_automations WHERE id = ? AND owner_user_id = ?`, automationId, ownerId);
}

export function listLog(ownerId: string, limit = 20): (WaLogRow & { student_name?: string })[] {
  return all<WaLogRow & { student_name?: string }>(
    `SELECT l.*, u.full_name AS student_name FROM wa_log l
     LEFT JOIN users u ON u.id = l.student_user_id
     WHERE l.owner_user_id = ? ORDER BY l.sent_at DESC LIMIT ?`, ownerId, limit);
}

export function addLog(ownerId: string, data: {
  studentId: string; messageId?: string | null; body: string; status: string; error?: string | null;
}) {
  run(`INSERT INTO wa_log (id, owner_user_id, student_user_id, message_id, channel, body, status, sent_at, error)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    id("wal"), ownerId, data.studentId, data.messageId || null, "whatsapp", data.body,
    data.status, nowIso(), data.error || null);
}

/* ===== مفتاح الإيقاف العام (الإدارة) ===== */
export function killSwitchOn(): boolean {
  return (get<{ value: string }>(`SELECT value FROM app_settings WHERE key = 'wa_kill'`)?.value ?? "0") === "1";
}

export function setKillSwitch(on: boolean) {
  const row = get(`SELECT value FROM app_settings WHERE key = 'wa_kill'`);
  if (row) run(`UPDATE app_settings SET value = ? WHERE key = 'wa_kill'`, on ? "1" : "0");
  else run(`INSERT INTO app_settings (key, value) VALUES ('wa_kill', ?)`, on ? "1" : "0");
}

/* ===== الموافقة (opt-in) ===== */
export function optinFor(phone: string) {
  return get<{ phone: string; opted_out_at: string | null }>(`SELECT * FROM wa_optins WHERE phone = ?`, phone);
}

export function setOptin(phone: string, on: boolean, userId?: string) {
  const clean = phone.replace(/[^\d+]/g, "");
  if (!clean) return;
  const now = nowIso();
  const row = optinFor(clean);
  if (!row) {
    // opted_in_at NOT NULL في الجدول، فبنسجّل وقت أول موافقة دايما
    run(`INSERT INTO wa_optins (phone, user_id, source, opted_in_at, opted_out_at) VALUES (?,?,?,?,?)`,
      clean, userId || null, "platform", now, on ? null : now);
    return;
  }
  run(`UPDATE wa_optins SET opted_out_at = ? WHERE phone = ?`, on ? null : now, clean);
}

export function statsForOwner(ownerId: string) {
  const sent = get<any>(`SELECT COUNT(*) c FROM wa_log WHERE owner_user_id = ? AND status = 'sent'`, ownerId)?.c ?? 0;
  const failed = get<any>(`SELECT COUNT(*) c FROM wa_log WHERE owner_user_id = ? AND status = 'failed'`, ownerId)?.c ?? 0;
  const templates = get<any>(`SELECT COUNT(*) c FROM wa_messages WHERE owner_user_id = ?`, ownerId)?.c ?? 0;
  const automations = get<any>(`SELECT COUNT(*) c FROM wa_automations WHERE owner_user_id = ? AND is_on = 1`, ownerId)?.c ?? 0;
  return { sent, failed, templates, automations };
}

/** بيانات رقم المدرس: الـID والتوكن بعد فك التشفير — للاستخدام على السيرفر بس. */
export function connectionCredentials(ownerId: string): { phoneNumberId: string; token: string } | null {
  const row = get<any>(`SELECT phone_number_id, access_token_enc FROM wa_connections WHERE owner_user_id = ?`, ownerId);
  if (!row?.phone_number_id || !row?.access_token_enc) return null;
  try {
    return { phoneNumberId: String(row.phone_number_id), token: decryptSecret(String(row.access_token_enc)) };
  } catch {
    return null;
  }
}

/** آخر 4 حروف بس للعرض — التوكن نفسه مبيتعرضش بعد الحفظ. */
export function connectionTokenTail(ownerId: string) {
  return get<{ access_token_last4: string | null }>(
    `SELECT access_token_last4 FROM wa_connections WHERE owner_user_id = ?`, ownerId
  )?.access_token_last4 ?? null;
}

/** حفظ رقم المدرس وتوكنه (مشفّر). */
export function saveConnectionCredentials(ownerId: string, kind: OwnerKind, phoneNumberId: string, token: string) {
  const enc = encryptSecret(token);
  const tail = last4(token);
  const row = getConnection(ownerId);
  if (!row) {
    run(`INSERT INTO wa_connections (owner_user_id, owner_kind, phone_number_id, access_token_enc, access_token_last4, status, created_at)
         VALUES (?,?,?,?,?,'pending',?)`, ownerId, kind, phoneNumberId, enc, tail, nowIso());
  } else {
    run(`UPDATE wa_connections SET phone_number_id = ?, access_token_enc = ?, access_token_last4 = ?, status = 'pending', connected_at = NULL
          WHERE owner_user_id = ?`, phoneNumberId, enc, tail, ownerId);
  }
}

export function clearConnectionCredentials(ownerId: string) {
  run(`UPDATE wa_connections SET phone_number_id = NULL, access_token_enc = NULL, access_token_last4 = NULL, status = 'pending', connected_at = NULL
        WHERE owner_user_id = ?`, ownerId);
}

/** اختبار الاتصال بميتا قبل الحفظ — بيرجّع اسم الرقم لو شغال. */
export async function testConnection(phoneNumberId: string, token: string): Promise<{ ok: boolean; name?: string; error?: string }> {
  if (!phoneNumberId || !token) return { ok: false, error: "اكتب رقم الهاتف والتوكن الأول." };
  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { ok: false, error: "ميتا رفضت البيانات دي. راجع رقم الهاتف والتوكن." };
    const body: any = await res.json().catch(() => ({}));
    const name = body?.verified_name ?? body?.display_phone_number ?? "";
    return { ok: true, name: String(name) };
  } catch {
    return { ok: false, error: "مش قادر أوصل لميتا دلوقتي. جرّب تاني." };
  }
}
