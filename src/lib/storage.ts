/**
 * اشتراك التخزين للمدرس: الخطط والأسعار كلها من لوحة الإدارة (مفيش رقم ثابت
 * في الكود)، والمساحة بتتحسب من ملفات المدرس نفسه، والتفعيل بقرار إدارة.
 */
import { all, get, id, nowIso, run } from "./db";
import { countN } from "./format";
import { channelForFeature } from "./credits";

export type StoragePlan = {
  id: string; name_ar: string; price_cents: number; months: number;
  cost_cents: number; margin_cents: number;
  storage_gb: number; domain_included: number; name_included: number; cover_key?: string | null;
  whatsapp_messages: number; plan_kind: string; feature_key: string | null;
  icon_key: string | null; color_key: string | null; is_active: number; note: string | null;
  unit_cost_cents: number; unit_margin_cents: number; units_included: number; validity_days: number;
};

/** سعر البيع = التكلفة + الهامش. مفيش سعر مكتوب في الكود ولا رقم ثابت. */
export function planPriceCents(plan: { cost_cents?: number; margin_cents?: number; price_cents?: number }): number {
  if (plan.cost_cents !== undefined && plan.margin_cents !== undefined) {
    return Number(plan.cost_cents ?? 0) + Number(plan.margin_cents ?? 0);
  }
  return Number(plan.price_cents ?? 0);
}

/** رصيد المنصة: المساحة المشتراة، المخصص للمدرسين، المستخدم فعليًا، والفاضي. */
export function poolStats() {
  const totalGb = settingNumber("storage_pool_gb", 0);
  const totalBytes = totalGb * 1024 * 1024 * 1024;
  let allocated = 0;
  let used = 0;
  try {
    const row = get<any>(`SELECT COALESCE(SUM(quota_bytes),0) AS q FROM teacher_storage WHERE status = 'active'`);
    allocated = Number(row?.q ?? 0);
  } catch { /* لسه مفيش اشتراكات */ }
  try {
    const row = get<any>(
      `SELECT COALESCE(SUM(m.byte_size),0) AS b FROM media_assets m
         JOIN user_roles r ON r.user_id = m.owner_user_id AND r.role = 'teacher'`
    );
    used = Number(row?.b ?? 0);
  } catch { /* لا شيء */ }
  return { totalBytes, allocated, used, free: Math.max(0, totalBytes - allocated) };
}

/** قوائم جاهزة للأيقونة واللون، الأدمن يختار منها، مفيش رفع صور. */
export const ICON_KEYS = ["storage", "domain", "search", "theme", "whatsapp", "verify"] as const;
export const COLOR_KEYS = ["primary", "accent", "info", "warn", "danger"] as const;
/** تسميات عربية للأيقونات والألوان، القيمة الداخلية إنجليزي وممنوع تظهر للمستخدم. */
export const ICON_LABELS: Record<string, string> = {
  storage: "تخزين", domain: "بحث", search: "عدسة بحث", theme: "تصميم", whatsapp: "واتساب", verify: "توثيق", sms: "رسالة SMS",
};
export const COLOR_LABELS: Record<string, string> = {
  primary: "بنفسجي", accent: "برتقالي", info: "أزرق", warn: "أصفر", danger: "أحمر",
};
export const FEATURE_KEYS = ["verify", "domain", "name", "theme", "whatsapp", "sms"] as const;
export const FEATURE_HINTS: Record<string, string> = {
  verify: "علامة توثيق تظهر على صفحتك للطلاب",
  domain: "اسم مستخدم إنجليزي وكلمات عربي تخليك تظهر الأول في البحث، وتوصل لك بالاسم لوحده.",
  name: "بيتحفظ اسمك وكلماتك اللي طلبتها، وتقدر تعدّلها وقت ما تحب من صفحة الدعم.",
  theme: "سمات تصميم إضافية لصفحة كورسك",
  whatsapp: "رسائل واتساب لطلابك من المنصة",
  sms: "رسائل SMS بتوصل للطالب حتى من غير إنترنت أو واتساب.",
};
export const FEATURE_LABELS: Record<string, string> = {
  verify: "توثيق الحساب", domain: "أولوية الظهور في البحث", name: "اسم مخصص يظهر في البحث",
  theme: "سمات التصميم", whatsapp: "باقة رسائل واتساب", sms: "باقة رسائل SMS",
};

/** وصف عربي مختصر لأي ميزة رسائل (واتساب أو SMS): الوحدات وصلاحيتها. */
export function unitsSummary(plan: { units_included?: number; validity_days?: number }) {
  const units = Number(plan.units_included ?? 0);
  const days = Number(plan.validity_days ?? 0);
  if (!units) return null;
  const unitText = countN(units, "unit");
  return days > 0 ? `${unitText} · صلاحية ${countN(days, "day")}` : `${unitText} · بدون تاريخ انتهاء`;
}

export function listStoragePlans(onlyActive = true): StoragePlan[] {
  try {
    return all<StoragePlan>(
      `SELECT id, name_ar, price_cents, cost_cents, margin_cents, months, storage_gb, domain_included, name_included,
              whatsapp_messages, plan_kind, feature_key, icon_key, color_key, is_active, note, cover_key,
              unit_cost_cents, unit_margin_cents, units_included, validity_days
         FROM plans ${onlyActive ? "WHERE is_active = 1" : ""}
        ORDER BY position, price_cents`
    );
  } catch { return []; }
}

/** باقة تخزين واحدة بالمعرّف، لصفحة التعديل. */
export function storagePlanById(planId: string) {
  try {
    return get<any>(
      `SELECT id, name_ar, price_cents, cost_cents, margin_cents, months, storage_gb, domain_included, name_included,
              whatsapp_messages, plan_kind, feature_key, icon_key, color_key, is_active, note,
              unit_cost_cents, unit_margin_cents, units_included, validity_days
         FROM plans WHERE id = ?`, planId
    );
  } catch { return null; }
}

/** المجموع الحقيقي من الملفات نفسها. */
function realBytes(teacherUserId: string): number {
  const row = get<any>(`SELECT COALESCE(SUM(byte_size), 0) AS total FROM media_assets WHERE owner_user_id = ?`, teacherUserId);
  return Number(row?.total ?? 0);
}

/**
 * المساحة المستخدمة = عدّاد الحجز في storage_usage (مش مجموع الملفات مباشرة)،
 * عشان الحجز والرفع يبقوا على نفس الرقم. أول مرة بيتعمل الصف من مجموع الملفات
 * الحقيقي، وجوب المصالحة بيصحّحه بعد كده.
 */
export function usedBytes(teacherUserId: string): number {
  try {
    const row = get<any>(`SELECT used_bytes FROM storage_usage WHERE teacher_user_id = ?`, teacherUserId);
    if (row) return Number(row.used_bytes ?? 0);
    const total = realBytes(teacherUserId);
    run(`INSERT OR IGNORE INTO storage_usage (teacher_user_id, used_bytes, updated_at) VALUES (?,?,?)`, teacherUserId, total, nowIso());
    return Number(get<any>(`SELECT used_bytes FROM storage_usage WHERE teacher_user_id = ?`, teacherUserId)?.used_bytes ?? total);
  } catch { return realBytes(teacherUserId); }
}

/**
 * حجز ذرّي: الزيادة بتحصل في جملة واحدة فيها الشرط، فلو اتنين رفعوا في نفس اللحظة
 * واحد بس بيعدي لأن قاعدة البيانات بتقفل الصف. اللي بيفشل بعد الحجز بيرجّع حجزه.
 */
export function reserveBytes(teacherUserId: string, size: number): { ok: boolean; quota: number; left: number; message?: string } {
  const current = currentStorage(teacherUserId);
  const quota = Number(current?.quota_bytes ?? 0) || freeAllowance().gb * 1024 * 1024 * 1024;
  usedBytes(teacherUserId);
  const changed = run(
    `UPDATE storage_usage SET used_bytes = used_bytes + ?, updated_at = ?
      WHERE teacher_user_id = ? AND used_bytes + ? <= ?`,
    size, nowIso(), teacherUserId, size, quota
  ).changes;
  const left = Math.max(0, quota - usedBytes(teacherUserId));
  if (changed === 1) return { ok: true, quota, left };
  return {
    ok: false, quota, left,
    message: `مساحتك خلصت: فاضل ${gbText(left)} من ${gbText(quota)}. تواصل مع إدارة المنصة لو محتاج مساحة أكبر.`,
  };
}

/** ترجيع حجز رفع فشل: العدّاد يرجع زي ما كان، مفيش مساحة محجوزة على الفاضي. */
export function releaseBytes(teacherUserId: string, size: number) {
  run(`UPDATE storage_usage SET used_bytes = MAX(0, used_bytes - ?), updated_at = ? WHERE teacher_user_id = ?`, size, nowIso(), teacherUserId);
}

/**
 * مصالحة العدّاد مع الملفات الحقيقية. بتتخطى أي حساب اتلمس في آخر دقيقتين،
 * عشان ما تصحّحش لغاية وهو لسه بيحجز في نفس اللحظة.
 */
export function reconcileStorageUsage(nowMs = Date.now()) {
  const cutoff = new Date(nowMs - 120000).toISOString();
  const rows = all<any>(
    `SELECT u.teacher_user_id AS id,
            COALESCE((SELECT SUM(m.byte_size) FROM media_assets m WHERE m.owner_user_id = u.teacher_user_id), 0) AS total
       FROM storage_usage u WHERE u.updated_at < ?`, cutoff
  );
  let fixed = 0;
  for (const r of rows) {
    const total = Number(r.total ?? 0);
    const changed = run(`UPDATE storage_usage SET used_bytes = ?, updated_at = ? WHERE teacher_user_id = ? AND updated_at < ?`,
      total, new Date(nowMs).toISOString(), r.id, cutoff).changes;
    if (changed === 1) fixed++;
  }
  return { checked: rows.length, fixed };
}

export type CurrentStorage = {
  id: string; plan_id: string | null; plan_name: string | null; starts_at: string;
  ends_at: string | null; status: string; quota_bytes: number; used_bytes: number;
} | null;

export function currentStorage(teacherUserId: string): CurrentStorage {
  try {
    const row = get<any>(
      `SELECT s.*, p.name_ar AS plan_name FROM teacher_storage s
         LEFT JOIN plans p ON p.id = s.plan_id
        WHERE s.teacher_user_id = ? AND s.status = 'active'
          AND (s.quota_bytes > 0 OR COALESCE(p.storage_gb, 0) > 0)
        ORDER BY s.created_at DESC LIMIT 1`, teacherUserId
    );
    if (!row) return null;
    return { ...row, used_bytes: usedBytes(teacherUserId) };
  } catch { return null; }
}

/** إعدادات المنصة: المساحة المجانية للمدرس الجديد ورسائل الواتساب المجانية. */
export function settingNumber(key: string, fallback = 0): number {
  try {
    const row = get<any>(`SELECT value FROM app_settings WHERE key = ?`, key);
    const n = Number(row?.value);
    return Number.isFinite(n) ? n : fallback;
  } catch { return fallback; }
}

export function settingText(key: string, fallback = ""): string {
  try {
    const row = get<any>(`SELECT value FROM app_settings WHERE key = ?`, key);
    return row?.value ?? fallback;
  } catch { return fallback; }
}

export function setSettingText(key: string, value: string) {
  run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, value);
}

/** نمط الدفع: الطالب يدفع للمنصة، أو للمدرس، أو مزيج. منطق التحصيل لسه مش مبني. */
export const PAYMENT_MODES = [
  { key: "platform", label: "الطالب يدفع للمنصة", hint: "المنصة تستلم، وبعدها بتسدد للمدرس" },
  { key: "teacher", label: "الطالب يدفع للمدرس مباشرة", hint: "على وسيلة الدفع اللي المدرس حاططها" },
  { key: "mixed", label: "مزيج", hint: "جزء للمنصة وجزء للمدرس، التفاصيل تتظبط قبل التشغيل" },
] as const;

export function paymentMode(): string {
  const v = settingText("payment_mode", "teacher");
  return PAYMENT_MODES.some((m) => m.key === v) ? v : "teacher";
}

export function setPaymentMode(mode: string) {
  const ok = PAYMENT_MODES.some((m) => m.key === mode) ? mode : "teacher";
  setSettingText("payment_mode", ok);
  return ok;
}

export function providerLinks() {
  return [
    { key: "provider_url_whatsapp", label: "أسعار واتساب", url: settingText("provider_url_whatsapp") },
    { key: "provider_url_sms", label: "مزود SMS", url: settingText("provider_url_sms") },
    { key: "provider_url_hosting", label: "الاستضافة", url: settingText("provider_url_hosting") },
  ];
}

export function setSettingNumber(key: string, value: number) {
  run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, String(value));
}

export function freeAllowance() {
  return {
    gb: settingNumber("storage_free_gb", 0),
    whatsapp: settingNumber("storage_free_whatsapp", 0),
  };
}

/** استهلاك المدرس مقسّم على كورساته، عشان يقدر يوزّع مساحته زي ما يحب. */
export function usageByCourse(teacherUserId: string) {
  try {
    return all<any>(
      `SELECT c.id, c.title, COALESCE(SUM(CASE WHEN m.owner_user_id = ? THEN m.byte_size ELSE 0 END), 0) AS bytes
         FROM courses c LEFT JOIN media_assets m ON m.course_id = c.id
        WHERE c.teacher_user_id = ? GROUP BY c.id ORDER BY bytes DESC`, teacherUserId, teacherUserId
    );
  } catch { return []; }
}

export function storagePercent(quota: number, used: number): number {
  if (!quota) return used > 0 ? 100 : 0;
  return Math.min(100, Math.round((used / quota) * 100));
}

/** النسبة الفاضلة بتتقرب لتحت، ولو أقل من 1% بترجع null عشان تتعرض «أقل من 1%». */
export function remainingPercent(quota: number, used: number): number | null {
  if (used <= 0) return 100;
  if (!quota) return 0;
  const raw = 100 - (used / quota) * 100;
  if (raw <= 0) return 0;
  const floored = Math.floor(raw);
  return floored < 1 ? null : floored;
}

export function gbText(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} جيجا`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} ميجا`;
}

/** بيانات تحصيل المنصة: الإدارة بتكتبها، والمدرس بيشوفها في صفحة المساحة. */
export const PAY_DETAIL_KEYS = [
  { key: "pay_wallet", label: "محفظة إلكترونية", hint: "رقم فودافون كاش أو إتصالات كاش" },
  { key: "pay_instapay", label: "إنستاباي", hint: "العنوان أو رقم الموبايل" },
  { key: "pay_bank", label: "تحويل بنكي", hint: "اسم البنك ورقم الحساب" },
  { key: "pay_note", label: "ملاحظة", hint: "أي تعليمات قبل التحويل" },
] as const;

/** كل الحقول بقيمتها (للأدمن)، حتى الفاضي منها. */
export function payDetailsAll() {
  return PAY_DETAIL_KEYS.map((d) => ({ ...d, value: settingText(d.key) }));
}

/** الحقول اللي عليها بيانات بس (للمدرس). */
export function payDetails() {
  return payDetailsAll().filter((d) => d.value.trim().length > 0);
}

/** طلب اشتراك أو تجديد، بيتحوّل لاشتراك بس بقرار إدارة. */
/** كل الأدمنيز، الطلب لازم يوصلهم كلهم لحظة ما يتقدم. */
function adminIds(): string[] {
  try { return all<any>(`SELECT user_id FROM user_roles WHERE role = 'admin'`).map((r: any) => r.user_id); } catch { return []; }
}

export function requestStorage(teacherUserId: string, planId: string, kind: "new" | "renew" = "new") {
  const plan = get<any>(`SELECT * FROM plans WHERE id = ? AND is_active = 1`, planId);
  if (!plan) return { ok: false as const, error: "الخطة مش متاحة" };
  const pending = get<any>(`SELECT id FROM storage_requests WHERE teacher_user_id = ? AND status = 'pending'`, teacherUserId);
  if (pending) return { ok: false as const, error: "فيه طلب مستني المراجعة بالفعل" };
  run(`INSERT INTO storage_requests (id, teacher_user_id, plan_id, kind, status, amount_cents, note, created_at)
       VALUES (?,?,?,?,'pending',?,?,?)`,
    id("sreq"), teacherUserId, planId, kind, plan.price_cents ?? 0, null, nowIso());
  // الإشعار بيفضل في قسم الطلبات لحد ما يترفض أو يتقبل، مش بيختفي لوحده.
  const teacher = get<any>(`SELECT full_name, phone FROM users WHERE id = ?`, teacherUserId);
  const { notify } = require("./system") as typeof import("./system");
  for (const adminId of adminIds()) {
    notify(adminId, "storage", "طلب اشتراك جديد",
      `${teacher?.full_name ?? "مدرس"} (${teacher?.phone ?? "مفيش رقم"}) طلب «${plan.name_ar}»، ${kind === "renew" ? "تجديد" : "اشتراك جديد"}`,
      "/app/admin/subscriptions");
  }
  return { ok: true as const };
}

export function pendingStorageRequests() {
  try {
    return all<any>(
      `SELECT r.*, u.full_name, u.phone, p.name_ar AS plan_name
         FROM storage_requests r
         JOIN users u ON u.id = r.teacher_user_id
         LEFT JOIN plans p ON p.id = r.plan_id
        WHERE r.status = 'pending' ORDER BY r.created_at`
    );
  } catch { return []; }
}

/** اعتماد الطلب: بيعمل اشتراك فعلي + مستحق على المدرس. */
export function approveStorage(requestId: string, adminId: string, note = "") {
  const req = get<any>(`SELECT * FROM storage_requests WHERE id = ? AND status = 'pending'`, requestId);
  if (!req) return { ok: false as const, error: "الطلب مش موجود أو اتعالج" };
  const plan = get<any>(`SELECT * FROM plans WHERE id = ?`, req.plan_id);
  if (!plan) return { ok: false as const, error: "الخطة مش موجودة" };
  const months = Number(plan.months ?? 0) || 1;
  const starts = nowIso();
  const ends = new Date(Date.now() + months * 30 * 864e5).toISOString();
  const quota = Number(plan.storage_gb ?? 0) * 1024 * 1024 * 1024;
  run(`UPDATE storage_requests SET status = 'approved', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?`,
    adminId, nowIso(), note || null, requestId);
  // باقة مش تخزين (رسايل مثلًا) مالهاش صف مساحة، وإلا بيبان للمدرس «اشتراك مساحة» بصفر جيجا.
  if (quota > 0) {
    run(`UPDATE teacher_storage SET status = 'renewed' WHERE teacher_user_id = ? AND status = 'active'`, req.teacher_user_id);
    run(`INSERT INTO teacher_storage (id, teacher_user_id, plan_id, starts_at, ends_at, status, quota_bytes, used_bytes, granted_by, note, created_at)
         VALUES (?,?,?,?,?,'active',?,?,?,?,?)`,
      id("tstor"), req.teacher_user_id, plan.id, starts, ends, quota, usedBytes(req.teacher_user_id), adminId, note || null, nowIso());
  }
  run(`INSERT INTO teacher_charges (id, teacher_user_id, kind, title, amount_cents, status, ref_id, note, created_at)
       VALUES (?,?,'storage',?,?,'unpaid',?,?,?)`,
    id("tchg"), req.teacher_user_id, `اشتراك تخزين، ${plan.name_ar}`, plan.price_cents ?? 0, requestId, null, nowIso());
  // ميزة رسائل (واتساب/SMS): كل اشتراك بيمنح دفعة رصيد جديدة، والباقي القديم بيتصفّر.
  const channel = channelForFeature(plan.feature_key);
  const units = Number(plan.units_included ?? plan.whatsapp_messages ?? 0);
  if (channel && units > 0) {
    const { grantCredits } = require("./credits") as typeof import("./credits");
    const validity = Number(plan.validity_days ?? 0) || months * 30;
    const res = grantCredits({ teacherUserId: req.teacher_user_id, planId: plan.id, channel, units, validityDays: validity, note: plan.name_ar });
    const { audit } = require("./system") as typeof import("./system");
    audit(adminId, "credits.grant", "user", req.teacher_user_id, { channel, units, validity, zeroed: res.zeroed });
  }
  return { ok: true as const };
}

/** مستحقات المنصة عند كل مدرس (اشتراك تخزين + أي بند تاني). */
/**
 * مستحقات المدرس = مجموع بنود teacher_charges اللي status = 'unpaid'.
 * مصدر كل بند مكتوب في title و kind (عمولة بيعة / اشتراك تخزين / غيره)،
 * و due_at هو تاريخ الاستحقاق. يعني الرقم عمره ما بيطلع من غير بند يفسّره:
 * لو مفيش بنود unpaid، المستحق = صفر والتقارير بتقول «مفيش مستحقات».
 * مفيش أي حساب تاني (مش هامش خطة ولا سعر خطة) بيدخل في الرقم ده.
 */
export function teacherDues(teacherUserId: string) {
  try {
    const rows = all<any>(
      `SELECT id, kind, title, amount_cents, due_at, created_at FROM teacher_charges
        WHERE teacher_user_id = ? AND status = 'unpaid' ORDER BY COALESCE(due_at, created_at)`, teacherUserId);
    const paidRow = get<any>(
      `SELECT COALESCE(SUM(amount_cents),0) AS paid FROM teacher_charges WHERE teacher_user_id = ? AND status = 'paid'`, teacherUserId);
    const due = rows.reduce((a: number, r: any) => a + Number(r.amount_cents ?? 0), 0);
    return { due, paid: Number(paidRow?.paid ?? 0), items: rows, count: rows.length };
  } catch { return { due: 0, paid: 0, items: [], count: 0 }; }
}

/** هل فيه مساحة كفاية لرفع بالحجم ده؟ رسالة واضحة فيها الفاضل وإزاي يجدد. */
export function storageRoomError(teacherUserId: string, extraBytes: number): string | null {
  const current = currentStorage(teacherUserId);
  const free = freeAllowance().gb * 1024 * 1024 * 1024;
  const quota = Number(current?.quota_bytes ?? 0) || free;
  const used = usedBytes(teacherUserId);
  if (used + extraBytes <= quota) return null;
  const left = Math.max(0, quota - used);
  return `مساحتك خلصت: فاضل ${gbText(left)} من ${gbText(quota)}. `
    + "تواصل مع إدارة المنصة لو محتاج مساحة أكبر.";
}

/**
 * تنبيهات التخزين: 80% و95% من المساحة، وقبل الانتهاء بـ7 أيام ويوم الانتهاء.
 * بيتشغّل من نفس المجدول الخارجي، وقيد unique بيمنع تكرار نفس التنبيه.
 */
export function runStorageTick(nowMs = Date.now()) {
  let sent = 0;
  try { reconcileStorageUsage(nowMs); } catch { /* المصالحة مش حرجة */ }
  // سلة الحذف بتتفضّى من نفس الدورة، فمفيش ملفات محذوفة بتفضل على القرص للأبد.
  try { require("./assetCleanup").purgeTrash(nowMs); } catch { /* السلة مش حرجة */ }
  try {
    const rows = all<any>(`SELECT * FROM teacher_storage WHERE status = 'active'`);
    // المدرسين اللي على المساحة المجانية بس مالهمش صف اشتراك، فماكانش بيوصلهم تحذير
    // قبل ما المساحة تخلص. بنحسبهم بكوتة المساحة المجانية وبنبعتلهم نفس التحذيرات.
    const freeQuota = freeAllowance().gb * 1024 * 1024 * 1024;
    if (freeQuota > 0) {
      const freeTeachers = all<any>(
        `SELECT u.id AS teacher_user_id FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher'
          WHERE NOT EXISTS (SELECT 1 FROM teacher_storage t WHERE t.teacher_user_id = u.id AND t.status = 'active')`);
      for (const t of freeTeachers) rows.push({ teacher_user_id: t.teacher_user_id, quota_bytes: freeQuota, ends_at: null, plan_id: null, free: true });
    }
    for (const row of rows) {
      const used = usedBytes(row.teacher_user_id);
      const quota = Number(row.quota_bytes ?? 0);
      const pct = quota ? (used / quota) * 100 : 0;
      const period = new Date(nowMs).toISOString().slice(0, 7); // الشهر
      const alerts: { kind: string; title: string; body: string }[] = [];
      if (pct >= 95) alerts.push({ kind: "space95", title: "مساحتك على وشك تخلص", body: `استخدمت ${Math.round(pct)} من 100 من مساحتك.` });
      else if (pct >= 80) alerts.push({ kind: "space80", title: "مساحتك قربت تخلص", body: `استخدمت ${Math.round(pct)} من 100 من مساحتك.` });
      if (row.ends_at) {
        const days = Math.ceil((new Date(row.ends_at).getTime() - nowMs) / 864e5);
        if (days <= 0) alerts.push({ kind: "expired", title: "اشتراك التخزين انتهى", body: "جدّد الاشتراك عشان تقدر ترفع ملفات جديدة." });
        else if (days <= 7) alerts.push({ kind: "expiring", title: "اشتراك التخزين قرب ينتهي", body: `فاضل ${countN(days, "day")} على انتهاء الاشتراك.` });
      }
      for (const a of alerts) {
        const exists = get<any>(`SELECT 1 AS x FROM storage_alerts WHERE teacher_user_id = ? AND kind = ? AND period_key = ?`,
          row.teacher_user_id, a.kind, period);
        if (exists) continue;
        run(`INSERT INTO storage_alerts (id, teacher_user_id, kind, period_key, created_at) VALUES (?,?,?,?,?)`,
          id("sal"), row.teacher_user_id, a.kind, period, nowIso());
        try {
          const { notify } = require("./system") as typeof import("./system");
          notify(row.teacher_user_id, "storage", a.title, a.body, "/app/teacher");
        } catch { /* الإشعار مش حرج */ }
        sent++;
      }
    }
  } catch { /* لسه مفيش اشتراكات */ }
  return { sent };
}

/** كل البنود المستنية لكل المدرسين، عشان جدول الأدمن يفصّل السبب بدل «+1 بند كمان». */
export function unpaidTeacherCharges() {
  try {
    return all<any>(
      `SELECT teacher_user_id, title, amount_cents, kind, COALESCE(due_at, created_at) AS due_at
         FROM teacher_charges WHERE status='unpaid'
        ORDER BY teacher_user_id, COALESCE(due_at, created_at)`
    );
  } catch { return []; }
}

export function teachersStorageOverview() {
  try {
    return all<any>(
      `SELECT u.id, u.full_name, u.phone,
              s.quota_bytes, s.ends_at, s.status AS sub_status, p.name_ar AS plan_name,
              (SELECT COALESCE(SUM(m.byte_size),0) FROM media_assets m WHERE m.owner_user_id = u.id) AS used_bytes,
              (SELECT COALESCE(SUM(c.amount_cents),0) FROM teacher_charges c WHERE c.teacher_user_id = u.id AND c.status='unpaid') AS due_cents,
              (SELECT c.title FROM teacher_charges c WHERE c.teacher_user_id = u.id AND c.status='unpaid' ORDER BY COALESCE(c.due_at, c.created_at) LIMIT 1) AS due_title,
              (SELECT COALESCE(c.due_at, c.created_at) FROM teacher_charges c WHERE c.teacher_user_id = u.id AND c.status='unpaid' ORDER BY COALESCE(c.due_at, c.created_at) LIMIT 1) AS due_at,
              (SELECT COUNT(*) FROM teacher_charges c WHERE c.teacher_user_id = u.id AND c.status='unpaid') AS due_count,
              (SELECT 1 FROM teacher_charges c WHERE c.teacher_user_id = u.id AND c.status='unpaid' AND c.kind='storage' LIMIT 1) AS has_unpaid_storage,
              (SELECT p2.name_ar FROM storage_requests sr JOIN plans p2 ON p2.id = sr.plan_id
                WHERE sr.teacher_user_id = u.id AND sr.status='pending' ORDER BY sr.created_at DESC LIMIT 1) AS pending_plan_name
         FROM users u
         JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher'
         LEFT JOIN teacher_storage s ON s.teacher_user_id = u.id AND s.status = 'active'
         LEFT JOIN plans p ON p.id = s.plan_id
        ORDER BY used_bytes DESC`
    );
  } catch { return []; }
}
