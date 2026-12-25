import { all, get, id, nowIso, run } from "./db";
import { ar } from "./format";

/**
 * خطط المدرس: الخطة والميزات والحدود كلها بيانات في قاعدة البيانات.
 * الكود بيعرف المفاتيح وبس (عشان يقدر يطبّقها)، والأسماء والأسعار والحدود
 * والأيام من لوحة الأدمن. أي تغيير بيسري على الطلب اللي بعده.
 */

// المفاتيح اللي ليها سطح فعلي في المنصة وبس. أي ميزة لسه مش موجودة
// ما تتحطّش هنا، عشان ما نبيعش حاجة المدرس ما يقدرش يستخدمها.
export type FeatureKey = "verified_badge" | "wa_campaigns" | "course_colors" | "themes";

export const FEATURES: { key: FeatureKey; label: string; hint: string }[] = [
  { key: "verified_badge", label: "علامة التوثيق", hint: "علامة «✓ موثّق» جنب اسم المدرس على كروت الكورسات" },
  { key: "wa_campaigns", label: "حملات واتساب", hint: "صفحة حملة الإرسال للمدرس" },
  { key: "course_colors", label: "ألوان الكورسات", hint: "اختيار شكل/لون كل كورس" },
  { key: "themes", label: "السمات والقوالب", hint: "تغيير شكل المنصة: القالب (كلاسيك/أفقي/مركّز) والألوان" },
];

export const FEATURE_LABEL: Record<string, string> = Object.fromEntries(FEATURES.map((f) => [f.key, f.label]));

export interface PlanRow {
  id: string; name_ar: string; price_cents: number; duration_days: number | null;
  course_limit: number | null; student_limit: number | null; is_active: number;
  position: number; note: string | null; discount_pct: number; cover_key: string | null;
  created_at: string; updated_at: string;
}

/**
 * الخصم نسبة مئوية بس، والسعر بيتحسب منها. التقريب لتحت لعدد صحيح من الجنيهات
 * عشان الطالب ما يدفعش أكتر من النسبة، والمعروض هو المدفوع بالظبط.
 * النسبة بتتحبس بين 0 و99 (100% معناها كورس مجاني، وده مساره التاني).
 */
export function planPrice(p: { price_cents: number; discount_pct?: number | null }) {
  const base = Math.max(0, Math.round(p.price_cents / 100));
  const pct = Math.min(99, Math.max(0, Math.round(Number(p.discount_pct ?? 0))));
  if (!pct || base === 0) return { base, final: base, pct: 0, hasDiscount: false };
  const final = Math.max(0, Math.floor((base * (100 - pct)) / 100));
  return { base, final, pct, hasDiscount: final < base };
}

export interface PlanWithFeatures extends PlanRow { features: Record<string, boolean> }

export function listPlans(includeHidden = false): PlanWithFeatures[] {
  const rows = all<PlanRow>(
    `SELECT * FROM plans ${includeHidden ? "" : "WHERE is_active = 1"} ORDER BY position, created_at`
  );
  const feats = all<{ plan_id: string; feature_key: string; is_on: number }>(`SELECT * FROM plan_features`);
  return rows.map((p) => {
    const features: Record<string, boolean> = Object.fromEntries(feats.filter((f) => f.plan_id === p.id).map((f) => [f.feature_key, Number(f.is_on) === 1]));
    // خطة قديمة اتعملت قبل ما «السمات» تبقى ميزة: المدفوعة بتفتحها والمجانية لأ،
    // وده نفس اللي بيطبّقه planAllows، عشان الشاشة تقول الحقيقة.
    if (features.themes === undefined) features.themes = Number(p.price_cents) > 0;
    return { ...p, features };
  });
}

export function getPlan(planId: string): PlanWithFeatures | undefined {
  return listPlans(true).find((p) => p.id === planId);
}

/* ---------- اشتراك المدرس ---------- */

export interface TeacherPlan {
  plan: PlanWithFeatures | null;      // الخطة السارية (أو المجانية لو خلص)
  source: "granted" | "expired" | "none";
  ends_at: string | null;             // نهاية الخطة الممنوحة (null = دايم)
  expired_plan: PlanWithFeatures | null;
}

/** الخطة المجانية: أول خطة سعرها صفر، ولو مفيش، مفيش حدود ومفيش ميزات. */
export function freePlan(): PlanWithFeatures | null {
  return listPlans().find((p) => p.price_cents === 0) ?? null;
}

export function teacherPlan(teacherUserId: string): TeacherPlan {
  const row = get<{ id: string; plan_id: string; ends_at: string | null; status: string }>(
    `SELECT * FROM teacher_subscriptions WHERE teacher_user_id = ? AND status = 'active'
     ORDER BY created_at DESC LIMIT 1`, teacherUserId
  );
  const free = freePlan();
  if (!row) return { plan: free ?? null, source: "none", ends_at: null, expired_plan: null };
  const plan = (row.plan_id ? getPlan(row.plan_id) : null) ?? null;
  const expired = Boolean(row.ends_at && row.ends_at < nowIso());
  if (expired) return { plan: free ?? null, source: "expired", ends_at: row.ends_at, expired_plan: plan };
  return { plan, source: "granted", ends_at: row.ends_at, expired_plan: null };
}

export function planAllows(teacherUserId: string, feature: string): boolean {
  const { plan } = teacherPlan(teacherUserId);
  if (!plan) return false;
  if (plan.features[feature] === true) return true;
  // مفتاح جديد على خطة قديمة: لو مفيش صف لسه، السمات بتتفتح للمدفوعة وتتقفل على المجانية،
  // لحد ما الأدمن يحفظ الخطة فيتكتب الصف الصريح.
  if (feature === "themes" && plan.features[feature] === undefined) return Number(plan.price_cents) > 0;
  return false;
}

/** حدود الخطة: عدد الكورسات وعدد الطلاب. null = بلا حد. */
export function planLimits(teacherUserId: string): { courses: number | null; students: number | null; planName: string } {
  const { plan } = teacherPlan(teacherUserId);
  return { courses: plan?.course_limit ?? null, students: plan?.student_limit ?? null, planName: plan?.name_ar ?? "بدون خطة" };
}

export function grantPlan(opts: { teacherUserId: string; planId: string; durationDays?: number | null; grantedBy: string; note?: string }) {
  const plan = getPlan(opts.planId);
  const now = nowIso();
  const days = opts.durationDays === undefined ? plan?.duration_days ?? null : opts.durationDays;
  const ends = days && days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null;
  // الاشتراك السابق بيتقفل بحالته، والتاريخ بيفضل زي ما هو.
  run(`UPDATE teacher_subscriptions SET status = 'removed' WHERE teacher_user_id = ? AND status = 'active'`, opts.teacherUserId);
  const subId = id("sub");
  run(`INSERT INTO teacher_subscriptions (id, teacher_user_id, plan_id, starts_at, ends_at, status, granted_by, note, created_at)
       VALUES (?,?,?,?,?,'active',?,?,?)`,
    subId, opts.teacherUserId, opts.planId, now, ends, opts.grantedBy, opts.note ?? null, now);
  return { id: subId, ends_at: ends };
}

export function removePlan(teacherUserId: string, actorId: string, note?: string) {
  run(`UPDATE teacher_subscriptions SET status = 'removed' WHERE teacher_user_id = ? AND status = 'active'`, teacherUserId);
  run(`INSERT INTO teacher_subscriptions (id, teacher_user_id, plan_id, starts_at, ends_at, status, granted_by, note, created_at)
       VALUES (?,?,NULL,?,'removed',?,?,?)`,
    id("sub"), teacherUserId, nowIso(), actorId, note ?? null, nowIso());
}

export function planHistory(teacherUserId: string) {
  return all<{ id: string; plan_id: string | null; starts_at: string; ends_at: string | null; status: string; note: string | null }>(
    `SELECT * FROM teacher_subscriptions WHERE teacher_user_id = ? ORDER BY created_at DESC`, teacherUserId
  );
}

/* ---------- طلبات الاشتراك ---------- */

export function openPlanRequest(teacherUserId: string, planId: string, note?: string) {
  const existing = get<{ id: string }>(
    `SELECT id FROM plan_requests WHERE teacher_user_id = ? AND status = 'open' LIMIT 1`, teacherUserId
  );
  if (existing) return existing.id;
  const reqId = id("preq");
  run(`INSERT INTO plan_requests (id, teacher_user_id, plan_id, status, note, created_at) VALUES (?,?,?,'open',?,?)`,
    reqId, teacherUserId, planId, note ?? null, nowIso());
  return reqId;
}

/** قرار الإدارة على طلب خطة: موافقة بتفعّل الخطة، ورفض بيسجّل السبب. */
export function decidePlanRequest(requestId: string, adminId: string, decision: "approve" | "reject", note?: string) {
  const req = get<any>(`SELECT * FROM plan_requests WHERE id = ? AND status = 'open'`, requestId);
  if (!req) return { ok: false as const, error: "الطلب مش موجود أو اتعالج" };
  if (decision === "approve") {
    grantPlan({ teacherUserId: req.teacher_user_id, planId: req.plan_id, grantedBy: adminId, note: note });
  }
  run(`UPDATE plan_requests SET status = ?, handled_by = ?, handled_at = ?, note = COALESCE(?, note) WHERE id = ?`,
    decision === "approve" ? "approved" : "rejected", adminId, nowIso(), note ?? null, requestId);
  return { ok: true as const };
}

export function listPlanRequests(status = "open") {
  return all<any>(
    `SELECT r.*, u.full_name, u.phone, p.name_ar AS plan_name
     FROM plan_requests r LEFT JOIN users u ON u.id = r.teacher_user_id
     LEFT JOIN plans p ON p.id = r.plan_id
     WHERE r.status = ? ORDER BY r.created_at DESC`, status
  );
}

/**
 * الخطط الافتراضية: 10 خطط بأسعار السوق المصري، كلها من نفس القالب وبيعدّلها الأدمن.
 * INSERT OR IGNORE عشان أي تعديل عمله الأدمن ما يتمسحش لو الفانكشن اتنادت تاني.
 */
export function seedPlans() {
  const now = nowIso();
  const seed: {
    id: string; name: string; price: number; months: number | null; courses: number | null;
    students: number | null; storage: number | null; wa: number | null; search: boolean;
    note: string; feats: FeatureKey[];
  }[] = [
    { id: "plan_free", name: "المجانية", price: 0, months: null, courses: 2, students: 50, storage: 1, wa: null, search: false,
      note: "تجرب المنصة من غير ما تدفع: كورسين و50 طالب و1 جيجا تخزين.", feats: [] },
    { id: "plan_start", name: "البداية", price: 99, months: 1, courses: 5, students: 150, storage: 5, wa: null, search: false,
      note: "للمدرس اللي لسه بيبدأ: 5 كورسات و150 طالب و5 جيجا.", feats: ["course_colors"] },
    { id: "plan_grow", name: "النمو", price: 199, months: 1, courses: 10, students: 300, storage: 15, wa: null, search: false,
      note: "لما الكورسات تزيد: 10 كورسات و300 طالب و15 جيجا.", feats: ["course_colors", "verified_badge"] },
    { id: "plan_pro", name: "المحترف", price: 299, months: 1, courses: 20, students: 600, storage: 30, wa: null, search: false,
      note: "علامة التوثيق وألوان الكورسات، مع 20 كورس و600 طالب.", feats: ["verified_badge", "course_colors"] },
    { id: "plan_plus", name: "بلس", price: 399, months: 1, courses: 30, students: 1000, storage: 50, wa: 500, search: false,
      note: "بتفتح حملات واتساب و500 رسالة، مع 30 كورس و1000 طالب.", feats: ["verified_badge", "course_colors", "wa_campaigns"] },
    { id: "plan_premium", name: "بريميوم", price: 599, months: 1, courses: null, students: 2000, storage: 100, wa: 1500, search: false,
      note: "كورسات بلا حد و2000 طالب و100 جيجا، وكل ميزات المنصة.", feats: ["verified_badge", "course_colors", "wa_campaigns"] },
    { id: "plan_academy", name: "الأكاديمية", price: 899, months: 1, courses: null, students: null, storage: 200, wa: 3000, search: true,
      note: "للأكاديميات: بلا حد كورسات ولا طلاب، 200 جيجا، وأولوية ظهور في البحث باسمك فوق نتايج البحث.", feats: ["verified_badge", "course_colors", "wa_campaigns"] },
    { id: "plan_year_basic", name: "السنوي الأساسي", price: 999, months: 12, courses: 10, students: 300, storage: 20, wa: null, search: false,
      note: "سنة كاملة بسعر أقل من 12 شهر: 10 كورسات و300 طالب و20 جيجا.", feats: ["course_colors", "verified_badge"] },
    { id: "plan_year_pro", name: "السنوي المحترف", price: 2499, months: 12, courses: null, students: 1000, storage: 100, wa: 2000, search: true,
      note: "سنة كاملة: كورسات بلا حد و1000 طالب و100 جيجا وأولوية ظهور في البحث.", feats: ["verified_badge", "course_colors", "wa_campaigns"] },
    { id: "plan_year_academy", name: "الأكاديمية السنوي", price: 4999, months: 12, courses: null, students: null, storage: 300, wa: 5000, search: true,
      note: "أرخص سعر للطالب على السنة: بلا حد كورسات ولا طلاب، 300 جيجا، وأولوية ظهور في البحث.", feats: ["verified_badge", "course_colors", "wa_campaigns"] },
  ];
  seed.forEach((p, i) => {
    run(`INSERT OR IGNORE INTO plans (id, name_ar, price_cents, duration_days, course_limit, student_limit, storage_gb,
           whatsapp_messages, domain_included, note, is_active, position, plan_kind, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,1,?,'teacher',?,?)`,
      p.id, p.name, p.price * 100, p.months === null ? null : p.months * 30, p.courses, p.students, p.storage ?? 0,
      p.wa ?? 0, p.search ? 1 : 0, p.note, i, now, now);
    for (const f of FEATURES) {
      run(`INSERT OR REPLACE INTO plan_features (plan_id, feature_key, is_on) VALUES (?,?,?)`, p.id, f.key, p.feats.includes(f.key) ? 1 : 0);
    }
  });
}

/** هل المدرس وصل لحد الطلاب في خطته؟ بيرجّع رسالة عربية لو وصل، أو null. */
export function studentLimitBlock(teacherUserId: string, studentUserId: string): string | null {
  const { students, planName } = planLimits(teacherUserId);
  if (students === null) return null;
  const row = get<{ c: number }>(
    `SELECT COUNT(DISTINCT e.student_user_id) AS c FROM enrollments e JOIN courses c ON c.id = e.course_id
     WHERE c.teacher_user_id = ? AND e.status = 'active'`, teacherUserId
  );
  const already = get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM enrollments e JOIN courses c ON c.id = e.course_id
     WHERE c.teacher_user_id = ? AND e.student_user_id = ? AND e.status = 'active'`, teacherUserId, studentUserId
  );
  if (Number(already?.c ?? 0) > 0) return null;
  if (Number(row?.c ?? 0) >= students) {
    return `خطتك «${planName}» بتسمح بـ ${ar(students)} طالب. الطالب ده هيبقى فوق الحد، فشيل طالب تاني عشان تبقى جوه الحد، أو تواصل مع إدارة المنصة.`;
  }
  return null;
}

/**
 * الكورسات اللي فوق حد الخطة: بتفضل ظاهرة ومتاحة للطالب، لكن المدرس ميقدرش
 * يعدّل فيها (قراءة فقط) لحد ما يخفّض أو يرقّي خطته. الأقدم هو اللي بيفضل مفتوح.
 */
export function readOnlyCourseIds(teacherUserId: string): string[] {
  const { courses } = planLimits(teacherUserId);
  if (courses === null) return [];
  const rows = all<{ id: string }>(
    `SELECT id FROM courses WHERE teacher_user_id = ? AND status != 'archived' ORDER BY created_at`, teacherUserId
  );
  return rows.slice(courses).map((r) => r.id);
}

/** رسالة عربية لو الكورس ده بقى للقراءة فقط بعد انتهاء/تصغير الخطة. */
export function readOnlyBlock(teacherUserId: string, courseId: string): string | null {
  return readOnlyCourseIds(teacherUserId).includes(courseId)
    ? "الكورس ده فوق حدود خطتك، فهو للقراءة بس دلوقتي. شيل كورس تاني عشان تبقى جوه الحد، أو تواصل مع إدارة المنصة، وترجع تعدّل فيه."
    : null;
}

/* ---------- إدارة الخطط من شاشة الأدمن ---------- */

export interface AdminPlan extends PlanWithFeatures {
  plan_kind: string; storage_gb: number | null; months: number | null;
  whatsapp_messages: number | null; cost_cents: number | null; margin_cents: number | null;
  unit_cost_cents: number | null; unit_margin_cents: number | null; units_included: number | null;
  validity_days: number | null; feature_key: string | null; icon_key: string | null; color_key: string | null;
  domain_included: number | null; name_included: number | null; group_limit: number | null; story_per_day: number | null;
}

/** كل الخطط بترتيبها، مقسومة مجموعتين: خطط المدرس، وخطط التشغيل والميزات. */
export function adminPlanGroups(): { teacher: AdminPlan[]; other: AdminPlan[] } {
  const rows = all<AdminPlan>(`SELECT * FROM plans ORDER BY position, created_at`);
  const feats = all<{ plan_id: string; feature_key: string; is_on: number }>(`SELECT * FROM plan_features`);
  const withFeatures = rows.map((p) => ({
    ...p,
    features: Object.fromEntries(feats.filter((f) => f.plan_id === p.id).map((f) => [f.feature_key, Number(f.is_on) === 1])),
  }));
  // باقات التخزين المدفوعة موقوفة دلوقتي: مفيش استضافة مدفوعة تحتها،
  // فمابنعرضهاش للبيع. الصفوف نفسها في القاعدة زي ما هي، والرجوع بسطر واحد.
  const STORAGE_PLANS_PAUSED = true;
  return {
    teacher: withFeatures.filter((p) => p.plan_kind === "teacher"),
    other: withFeatures.filter((p) => p.plan_kind !== "teacher" && !(STORAGE_PLANS_PAUSED && p.plan_kind === "storage") && !(p.feature_key === "whatsapp" || p.feature_key === "sms")),
  };
}

/** ترتيب المجموعة 0..n-1 وتثبيته، عشان أول حركة ترتيب تلاقي أرقام واضحة. */
function normalizePlanPositions(planKind: string) {
  const group = planKind === "teacher"
    ? all<{ id: string }>(`SELECT id FROM plans WHERE plan_kind = 'teacher' ORDER BY position, created_at`)
    : all<{ id: string }>(`SELECT id FROM plans WHERE plan_kind != 'teacher' ORDER BY position, created_at`);
  group.forEach((p, i) => run(`UPDATE plans SET position = ? WHERE id = ?`, i, p.id));
}

/** تحريك خطة خطوة لفوق أو لتحت جوه مجموعتها. بيرجّع false لو هي أول/آخر واحدة. */
export function movePlan(planId: string, dir: "up" | "down"): boolean {
  const row = get<{ position: number; plan_kind: string }>(`SELECT position, plan_kind FROM plans WHERE id = ?`, planId);
  if (!row) return false;
  normalizePlanPositions(row.plan_kind);
  const now = get<{ position: number }>(`SELECT position FROM plans WHERE id = ?`, planId);
  const from = Number(now?.position ?? 0);
  const to = from + (dir === "up" ? -1 : 1);
  const other = get<{ id: string }>(
    row.plan_kind === "teacher"
      ? `SELECT id FROM plans WHERE plan_kind = 'teacher' AND position = ?`
      : `SELECT id FROM plans WHERE plan_kind != 'teacher' AND position = ?`,
    to
  );
  if (!other) return false;
  run(`UPDATE plans SET position = ? WHERE id = ?`, to, planId);
  run(`UPDATE plans SET position = ? WHERE id = ?`, from, other.id);
  return true;
}

/** أول ترتيب فاضي في المجموعة، عشان الخطة الجديدة تروح الآخر مش صفر. */
export function nextPlanPosition(planKind: string): number {
  const row = get<{ m: number | null }>(
    planKind === "teacher"
      ? `SELECT MAX(position) AS m FROM plans WHERE plan_kind = 'teacher'`
      : `SELECT MAX(position) AS m FROM plans WHERE plan_kind != 'teacher'`
  );
  return Number(row?.m ?? -1) + 1;
}

/** مفاتيح الميزات للخطة: المفتاح اللي مش في القايمة بيتقفل. */
export function savePlanFeatures(planId: string, on: string[]) {
  for (const f of FEATURES) {
    run(`INSERT OR REPLACE INTO plan_features (plan_id, feature_key, is_on) VALUES (?,?,?)`, planId, f.key, on.includes(f.key) ? 1 : 0);
  }
}

/** حدود الخطة كنص عربي للعرض: null = بلا حد. */
export function planLimitText(p: { course_limit?: number | null; student_limit?: number | null }): string {
  const c = p.course_limit === null || p.course_limit === undefined ? "بلا حد كورسات" : `${ar(Number(p.course_limit))} كورس`;
  const s = p.student_limit === null || p.student_limit === undefined ? "بلا حد طلاب" : `${ar(Number(p.student_limit))} طالب`;
  return `${c}، ${s}`;
}
