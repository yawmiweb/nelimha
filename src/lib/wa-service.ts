/**
 * مستويات خدمة رسايل واتساب للمدرس.
 *
 * القرار: اشتراك المدرس عندنا على الخدمة نفسها، وتكلفة رسايل ميتا على حسابه هو
 * عند ميتا. يعني إحنا مش بندفع عن حد، والخدمة بتتحدد بمستوى مش بعدد رسايل.
 *
 * - شكل المستويات وميزاتها مكتوب هنا (قرار منتج ثابت).
 * - الأسعار والتفعيل بيتحكموا من لوحة الإدارة (`wa_service_levels`).
 * - مين على أي مستوى بيتحدد بقرار الإدارة (`wa_teacher_services`).
 * - المدرس بيطلب، والإدارة بتوافق (`wa_service_requests`) وكل قرار بيتسجل.
 *
 * مفيش أي كتابة في الداتابيز وقت القراءة: لو الجدول فاضي، السعر بيظهر
 * «لسه متحدد» لحد ما الإدارة تحفظه.
 */
import { all, get, id, nowIso, run } from "./db";

export type LevelKey = "basic" | "plus" | "pro";

export type ServiceFeature =
  | "manual" | "templates" | "log"
  | "automations" | "results" | "schedule" | "stats"
  | "groups" | "performance" | "followup" | "team" | "reports";

export type LevelDef = {
  key: LevelKey; name_ar: string; tagline: string; rank: number;
  features: string[]; keys: ServiceFeature[];
};

const BASIC_KEYS: ServiceFeature[] = ["manual", "templates", "log"];
const PLUS_KEYS: ServiceFeature[] = [...BASIC_KEYS, "automations", "results", "schedule", "stats"];
const PRO_KEYS: ServiceFeature[] = [...PLUS_KEYS, "groups", "performance", "followup", "team", "reports"];

export const SERVICE_LEVELS: LevelDef[] = [
  {
    key: "basic", name_ar: "الأساسية", tagline: "تبعت بإيدك لكل طالب أو ولي أمر", rank: 1,
    features: [
      "إرسال يدوي لكل طالب أو ولي أمر",
      "قوايم جاهزة: كورس، اللي دفعوا، اللي ما دفعوش، أولياء الأمور",
      "قوالب رسايل جاهزة",
      "سجل بكل رسالة خرجت",
    ],
    keys: BASIC_KEYS,
  },
  {
    key: "plus", name_ar: "المتقدمة", tagline: "إشعارات وجدولة وإحصائيات", rank: 2,
    features: [
      "كل حاجة في الأساسية",
      "إشعارات المحاضرات والواجبات والامتحانات",
      "إرسال النتائج لولي الأمر والطالب",
      "جدولة رسايل تنزل في ميعادها",
      "إحصائيات استخدام",
    ],
    keys: PLUS_KEYS,
  },
  {
    key: "pro", name_ar: "الاحتراف", tagline: "مجموعات ومتابعة وتقارير", rank: 3,
    features: [
      "كل حاجة في المتقدمة",
      "مجموعات مخصصة من طلابك",
      "رسايل حسب أداء الطالب",
      "متابعة اللي غاب واللي ما سلّمنش الواجب",
      "إدارة مساعدين وصلاحياتهم",
      "تقارير تفصيلية",
    ],
    keys: PRO_KEYS,
  },
];

/** أسماء الميزات بالعربي — للمسمّى اللي بيظهر في القفل. */
export const FEATURE_LABELS: Record<ServiceFeature, string> = {
  manual: "الإرسال اليدوي",
  templates: "القوالب الجاهزة",
  log: "سجل الرسائل",
  automations: "الإشعارات التلقائية",
  results: "إرسال النتائج",
  schedule: "جدولة الرسائل",
  stats: "إحصائيات الاستخدام",
  groups: "المجموعات المخصصة",
  performance: "رسايل حسب الأداء",
  followup: "متابعة الغياب والواجبات",
  team: "إدارة المساعدين",
  reports: "التقارير التفصيلية",
};

export function levelDef(key: string | null | undefined): LevelDef | null {
  return SERVICE_LEVELS.find((l) => l.key === key) ?? null;
}

export function levelName(key: string | null | undefined): string {
  return levelDef(key)?.name_ar ?? "مفيش مستوى";
}

/** أقل مستوى بيفتح الميزة دي — بيتقال للمدرس عشان يعرف يرقّي لمين. */
export function levelForFeature(feature: ServiceFeature): LevelDef {
  return SERVICE_LEVELS.find((l) => l.keys.includes(feature)) ?? SERVICE_LEVELS[SERVICE_LEVELS.length - 1];
}

export type LevelPrice = { key: LevelKey; price_cents: number; months: number; is_active: number };

function priceRow(key: string): LevelPrice {
  let row: any = null;
  try { row = get<any>(`SELECT level_key, price_cents, months, is_active FROM wa_service_levels WHERE level_key = ?`, key); } catch { row = null; }
  return {
    key: key as LevelKey,
    price_cents: Number(row?.price_cents ?? 0),
    months: Number(row?.months ?? 1) || 1,
    is_active: row ? Number(row.is_active ?? 1) : 1,
  };
}

export type SaleLevel = LevelDef & LevelPrice;

/** المستويات المعروضة للبيع: الشكل من الكود والسعر من الإدارة. */
export function levelsForSale(): SaleLevel[] {
  return SERVICE_LEVELS.map((l) => ({ ...l, ...priceRow(l.key) }));
}

/** حفظ سعر ومدة مستوى — من لوحة الإدارة فقط. */
export function saveLevelPrice(key: string, priceCents: number, months: number, isActive: boolean, actorId: string) {
  const def = levelDef(key);
  if (!def) return { ok: false as const, error: "المستوى مش معروف" };
  const cents = Math.max(0, Math.round(Number(priceCents) || 0));
  const m = Math.max(1, Math.round(Number(months) || 1));
  run(`INSERT INTO wa_service_levels (level_key, price_cents, months, is_active, updated_at) VALUES (?,?,?,?,?)
       ON CONFLICT(level_key) DO UPDATE SET price_cents = excluded.price_cents, months = excluded.months,
         is_active = excluded.is_active, updated_at = excluded.updated_at`,
    key, cents, m, isActive ? 1 : 0, nowIso());
  try {
    const { audit } = require("./system") as typeof import("./system");
    audit(actorId, "wa_level.save", "wa_service_level", key, { price_cents: cents, months: m, is_active: isActive });
  } catch { /* التدقيق مش حرج */ }
  return { ok: true as const };
}

export type TeacherService = {
  level: LevelKey; level_name: string; status: "active" | "expired" | "paused";
  starts_at: string; ends_at: string | null; days_left: number | null;
};

/** مستوى المدرس الحالي — الحالة محسوبة من التاريخ، مش مخزّنة. */
export function teacherService(teacherUserId: string): TeacherService | null {
  let row: any = null;
  try { row = get<any>(`SELECT * FROM wa_teacher_services WHERE teacher_user_id = ?`, teacherUserId); } catch { return null; }
  if (!row) return null;
  const def = levelDef(row.level_key);
  if (!def) return null;
  const paused = String(row.status ?? "") === "paused";
  const expired = !!row.ends_at && new Date(row.ends_at).getTime() <= Date.now();
  const status: TeacherService["status"] = paused ? "paused" : expired ? "expired" : "active";
  const days_left = row.ends_at ? Math.ceil((new Date(row.ends_at).getTime() - Date.now()) / 864e5) : null;
  return { level: def.key, level_name: def.name_ar, status, starts_at: row.starts_at, ends_at: row.ends_at ?? null, days_left };
}

/** الخدمة الشغالة فعلًا — أي حاجة تانية بتقفل الميزات. */
export function activeService(teacherUserId: string): TeacherService | null {
  const s = teacherService(teacherUserId);
  return s && s.status === "active" ? s : null;
}

export function canUse(teacherUserId: string, feature: ServiceFeature): boolean {
  const s = activeService(teacherUserId);
  if (!s) return false;
  return levelDef(s.level)!.keys.includes(feature);
}

/** الميزات اللي المستوى الحالي بيفتحها — للعرض في الصفحة. */
export function unlockedFeatures(level: LevelKey | null): ServiceFeature[] {
  return levelDef(level)?.keys ?? [];
}

/* ===== الطلبات ===== */
function adminIds(): string[] {
  try { return all<any>(`SELECT user_id FROM user_roles WHERE role = 'admin'`).map((r: any) => r.user_id); } catch { return []; }
}

export function requestService(teacherUserId: string, levelKey: string, kind: "new" | "renew" = "new") {
  const def = levelDef(levelKey);
  if (!def) return { ok: false as const, error: "اختار المستوى الأول." };
  const price = priceRow(def.key);
  if (!price.is_active) return { ok: false as const, error: "المستوى ده مش متاح دلوقتي." };
  const pending = get<any>(`SELECT id FROM wa_service_requests WHERE teacher_user_id = ? AND status = 'pending'`, teacherUserId);
  if (pending) return { ok: false as const, error: "فيه طلب مستني المراجعة بالفعل." };
  run(`INSERT INTO wa_service_requests (id, teacher_user_id, level_key, kind, status, created_at)
       VALUES (?,?,?,?,'pending',?)`, id("wsrq"), teacherUserId, def.key, kind, nowIso());
  const teacher = get<any>(`SELECT full_name, phone FROM users WHERE id = ?`, teacherUserId);
  try {
    const { notify } = require("./system") as typeof import("./system");
    for (const adminId of adminIds()) {
      notify(adminId, "whatsapp", "طلب خدمة رسايل",
        `${teacher?.full_name ?? "مدرس"} (${teacher?.phone ?? "مفيش رقم"}) طلب مستوى «${def.name_ar}» — ${kind === "renew" ? "تجديد" : "اشتراك جديد"}`,
        "/app/admin/wa-service");
    }
  } catch { /* الإشعار مش حرج */ }
  return { ok: true as const };
}

export function pendingServiceRequests() {
  try {
    return all<any>(
      `SELECT r.*, u.full_name, u.phone FROM wa_service_requests r
         JOIN users u ON u.id = r.teacher_user_id
        WHERE r.status = 'pending' ORDER BY r.created_at`
    );
  } catch { return []; }
}

function logEvent(teacherUserId: string, levelKey: string | null, kind: string, actorId: string | null, note: string | null) {
  try {
    run(`INSERT INTO wa_service_events (id, teacher_user_id, level_key, kind, note, actor_id, created_at)
         VALUES (?,?,?,?,?,?,?)`, id("wsev"), teacherUserId, levelKey, kind, note, actorId, nowIso());
  } catch { /* السجل مش حرج */ }
}

/** تفعيل أو ترقية أو تجديد — كلهم بقرار إدارة. */
export function setTeacherService(opts: {
  teacherUserId: string; levelKey: string; months: number; adminId: string; note?: string;
}) {
  const def = levelDef(opts.levelKey);
  if (!def) return { ok: false as const, error: "المستوى مش معروف" };
  const months = Math.max(1, Math.round(Number(opts.months) || 1));
  const current = get<any>(`SELECT * FROM wa_teacher_services WHERE teacher_user_id = ?`, opts.teacherUserId);
  const starts = nowIso();
  // التجديد بيضيف على المدة الفاضلة لو الخدمة لسه شغالة على نفس المستوى.
  const sameLevel = current && String(current.level_key) === def.key && current.status === "active"
    && current.ends_at && new Date(current.ends_at).getTime() > Date.now();
  const base = sameLevel ? new Date(current.ends_at).getTime() : Date.now();
  const ends = new Date(base + months * 30 * 864e5).toISOString();
  run(`INSERT INTO wa_teacher_services (teacher_user_id, level_key, status, starts_at, ends_at, decided_by, note, updated_at)
       VALUES (?,?,'active',?,?,?,?,?)
       ON CONFLICT(teacher_user_id) DO UPDATE SET level_key = excluded.level_key, status = 'active',
         starts_at = excluded.starts_at, ends_at = excluded.ends_at, decided_by = excluded.decided_by,
         note = excluded.note, updated_at = excluded.updated_at`,
    opts.teacherUserId, def.key, starts, ends, opts.adminId, opts.note ?? null, starts);
  logEvent(opts.teacherUserId, def.key, sameLevel ? "renew" : "activate", opts.adminId, opts.note ?? null);
  return { ok: true as const, ends_at: ends };
}

export function pauseService(teacherUserId: string, adminId: string, note = "") {
  run(`UPDATE wa_teacher_services SET status = 'paused', note = ?, decided_by = ?, updated_at = ? WHERE teacher_user_id = ?`,
    note || null, adminId, nowIso(), teacherUserId);
  logEvent(teacherUserId, null, "pause", adminId, note || null);
  return { ok: true as const };
}

export function resumeService(teacherUserId: string, adminId: string) {
  run(`UPDATE wa_teacher_services SET status = 'active', updated_at = ? WHERE teacher_user_id = ?`, nowIso(), teacherUserId);
  logEvent(teacherUserId, null, "resume", adminId, null);
  return { ok: true as const };
}

export function approveServiceRequest(requestId: string, adminId: string, months?: number) {
  const req = get<any>(`SELECT * FROM wa_service_requests WHERE id = ? AND status = 'pending'`, requestId);
  if (!req) return { ok: false as const, error: "الطلب مش موجود أو اتعالج" };
  const price = priceRow(String(req.level_key));
  const res = setTeacherService({
    teacherUserId: String(req.teacher_user_id), levelKey: String(req.level_key),
    months: months && months > 0 ? months : price.months, adminId, note: "من طلب المدرس",
  });
  if (!res.ok) return res;
  run(`UPDATE wa_service_requests SET status = 'approved', decided_by = ?, decided_at = ? WHERE id = ?`,
    adminId, nowIso(), requestId);
  // المستحق على المدرس: بند في مستحقات المنصة، بيفضل ظاهر لحد ما يتحصّل.
  try {
    run(`INSERT INTO teacher_charges (id, teacher_user_id, kind, title, amount_cents, status, ref_id, note, created_at)
         VALUES (?,?,'whatsapp',?,?,'unpaid',?,?,?)`,
      id("tchg"), req.teacher_user_id, `اشتراك خدمة رسايل — ${levelName(req.level_key)}`,
      price.price_cents, requestId, null, nowIso());
  } catch { /* البند مش حرج */ }
  logEvent(String(req.teacher_user_id), String(req.level_key), "request_approved", adminId, null);
  return { ok: true as const };
}

export function rejectServiceRequest(requestId: string, adminId: string, note = "") {
  const req = get<any>(`SELECT id, teacher_user_id FROM wa_service_requests WHERE id = ? AND status = 'pending'`, requestId);
  if (!req) return { ok: false as const, error: "الطلب مش موجود أو اتعالج" };
  run(`UPDATE wa_service_requests SET status = 'rejected', decided_by = ?, decided_at = ?, note = ? WHERE id = ?`,
    adminId, nowIso(), note || null, requestId);
  logEvent(String(req.teacher_user_id), null, "request_rejected", adminId, note || null);
  return { ok: true as const };
}

/* ===== نظرة الإدارة ===== */

/** استهلاك المدرس: عدد الرسايل اللي خرجت في آخر 30 يوم + آخر إرسال + الأخطاء. */
export function teacherUsage(teacherUserId: string) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  try {
    const row = get<any>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN sent_at >= ? THEN 1 ELSE 0 END) AS last30,
              SUM(CASE WHEN sent_at >= ? AND status = 'sent' THEN 1 ELSE 0 END) AS ok30,
              SUM(CASE WHEN sent_at >= ? AND status <> 'sent' THEN 1 ELSE 0 END) AS err30,
              MAX(sent_at) AS last_at
         FROM wa_log WHERE owner_user_id = ?`, since, since, since, teacherUserId);
    return {
      total: Number(row?.total ?? 0), last30: Number(row?.last30 ?? 0),
      ok30: Number(row?.ok30 ?? 0), err30: Number(row?.err30 ?? 0), last_at: row?.last_at ?? null,
    };
  } catch { return { total: 0, last30: 0, ok30: 0, err30: 0, last_at: null }; }
}

export type ServiceTeacherRow = {
  id: string; full_name: string; phone: string | null;
  level_key: string | null; svc_status: string | null; ends_at: string | null;
  phone_number_id: string | null; token_tail: string | null; conn_status: string | null;
  sends30: number; err30: number; last_send: string | null; pending: number;
};

/** كل المدرسين وحالة خدمتهم ورقمهم واستهلاكهم — لجدول الإدارة. */
export function serviceTeachers(): ServiceTeacherRow[] {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  try {
    return all<ServiceTeacherRow>(
      `SELECT u.id, u.full_name, u.phone,
              s.level_key, s.status AS svc_status, s.ends_at,
              w.phone_number_id, w.access_token_last4 AS token_tail, w.status AS conn_status,
              (SELECT COUNT(*) FROM wa_log l WHERE l.owner_user_id = u.id AND l.sent_at >= ? AND l.status = 'sent') AS sends30,
              (SELECT COUNT(*) FROM wa_log l WHERE l.owner_user_id = u.id AND l.sent_at >= ? AND l.status <> 'sent') AS err30,
              (SELECT MAX(l.sent_at) FROM wa_log l WHERE l.owner_user_id = u.id) AS last_send,
              (SELECT COUNT(*) FROM wa_service_requests r WHERE r.teacher_user_id = u.id AND r.status = 'pending') AS pending
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id AND ur.role = 'teacher'
         LEFT JOIN wa_teacher_services s ON s.teacher_user_id = u.id
         LEFT JOIN wa_connections w ON w.owner_user_id = u.id
        ORDER BY (s.level_key IS NULL), u.full_name`, since, since
    );
  } catch { return []; }
}

/** سجل عمليات الإرسال والأخطاء — آخر اللي حصل على المنصة كلها. */
export function serviceSendLog(limit = 40) {
  try {
    return all<any>(
      `SELECT l.id, l.status, l.channel, l.sent_at, l.error, u.full_name AS teacher_name, s.full_name AS student_name
         FROM wa_log l
         LEFT JOIN users u ON u.id = l.owner_user_id
         LEFT JOIN users s ON s.id = l.student_user_id
        ORDER BY l.sent_at DESC LIMIT ?`, limit);
  } catch { return []; }
}

/** آخر قرارات الخدمة (تفعيل/إيقاف/تجديد) — عشان يبان مين عمل إيه وامتى. */
export function serviceEvents(limit = 20) {
  try {
    return all<any>(
      `SELECT e.id, e.kind, e.level_key, e.note, e.created_at, u.full_name AS teacher_name
         FROM wa_service_events e LEFT JOIN users u ON u.id = e.teacher_user_id
        ORDER BY e.created_at DESC LIMIT ?`, limit);
  } catch { return []; }
}

/** ملخص سريع فوق صفحة الإدارة. */
export function serviceSummary() {
  const rows = serviceTeachers();
  const active = rows.filter((r) => r.level_key && r.svc_status === "active" && (!r.ends_at || new Date(r.ends_at).getTime() > Date.now()));
  const connected = rows.filter((r) => r.phone_number_id && r.token_tail);
  return {
    teachers: rows.length,
    active: active.length,
    connected: connected.length,
    pending: rows.reduce((a, r) => a + Number(r.pending ?? 0), 0),
    sends30: rows.reduce((a, r) => a + Number(r.sends30 ?? 0), 0),
    err30: rows.reduce((a, r) => a + Number(r.err30 ?? 0), 0),
  };
}

export const EVENT_LABELS: Record<string, string> = {
  activate: "تفعيل", renew: "تجديد", pause: "إيقاف", resume: "رجوع الخدمة",
  request_approved: "اعتماد طلب", request_rejected: "رفض طلب",
};
