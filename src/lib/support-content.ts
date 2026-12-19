/**
 * نصوص الدعم من الداتابيز: رسالة الترحيب المثبتة، الرد التلقائي، والأسئلة الشائعة.
 * مفيش أي نص منها مكتوب في الكود غير كقيمة افتراضية أول مرة بس.
 */
import { all, get, id, nowIso, run } from "@/lib/db";

// الجدولين بيتأكدوا هنا كمان: سكربت المخطط بيرفض بعض الـCREATE الجديدة،
// فالضمان إن صفحة الدعم تشتغل على أي قاعدة من غير خطوة يدوية.
let ensured = false;
function ensureTables() {
  if (ensured) return;
  try {
    run(`CREATE TABLE IF NOT EXISTS support_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)`);
    run(`CREATE TABLE IF NOT EXISTS support_faqs (id TEXT PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`);
  } catch {}
  ensured = true;
}

export const SUPPORT_TEXT_KEYS = {
  welcome: "رسالة الترحيب المثبتة أعلى المحادثة",
  auto_reply: "الرد التلقائي على أول رسالة",
} as const;

const DEFAULTS: Record<string, string> = {
  welcome:
    "أهلًا بيك في دعم نِلِمّها. اكتب مشكلتك بالتفصيل، ولو ليها صورة ارفعها، وهنرد عليك في أسرع وقت. لو سؤالك من الأسئلة الشائعة تحت، هتلاقي الإجابة على طول.",
  auto_reply:
    "وصلتنا رسالتك، وآسفين على أي إزعاج. فريق الدعم بيراجعها وهيرد عليك في أسرع وقت ممكن. لو حصل تأخير، اكتب «متابعة» في نفس المحادثة وهنرجعلك.",
};

export function supportText(key: keyof typeof SUPPORT_TEXT_KEYS): string {
  ensureTables();
  const row = get<any>(`SELECT value FROM support_settings WHERE key = ?`, key);
  return row?.value ?? DEFAULTS[key];
}

export function saveSupportText(key: string, value: string) {
  ensureTables();
  run(`INSERT INTO support_settings (key, value, updated_at) VALUES (?,?,?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`, key, value, nowIso());
}

export type Faq = { id: string; question: string; answer: string; sort: number; is_active: number };

export function listFaqs(onlyActive = false): Faq[] {
  ensureTables();
  return all<Faq>(
    `SELECT id, question, answer, sort, is_active FROM support_faqs ${onlyActive ? "WHERE is_active = 1" : ""}
      ORDER BY sort, created_at`
  );
}

export function upsertFaq(input: { id?: string; question: string; answer: string; sort?: number; is_active?: number }) {
  ensureTables();
  const now = nowIso();
  if (input.id) {
    run(`UPDATE support_faqs SET question = ?, answer = ?, sort = ?, is_active = ? WHERE id = ?`,
      input.question, input.answer, input.sort ?? 0, input.is_active ?? 1, input.id);
    return input.id;
  }
  const newId = id("faq");
  run(`INSERT INTO support_faqs (id, question, answer, sort, is_active, created_at) VALUES (?,?,?,?,?,?)`,
    newId, input.question, input.answer, input.sort ?? 0, input.is_active ?? 1, now);
  return newId;
}

export function deleteFaq(faqId: string) {
  ensureTables();
  run(`DELETE FROM support_faqs WHERE id = ?`, faqId);
}
