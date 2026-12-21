/**
 * محفظة الطالب: رصيد بالجنيه، شحن بطرق متظبطة بس، وشراء الكورس بيخصم ويسجّل فورًا.
 * كل حركة بتتسجل بطريقتها ومرجعها، وأرصدة المدرسين بتتحسب من نفس الحركات.
 */
import { all, batch, get, run, id, nowIso } from "@/lib/db";

export type WalletMethodKind = "fawry" | "instapay" | "vodafone_cash" | "etisalat_cash" | "paypal" | "bank" | "other";

export const METHOD_KINDS: { key: WalletMethodKind; label: string; hint: string }[] = [
  { key: "fawry", label: "فوري", hint: "كود فوري من أقرب مركز" },
  { key: "instapay", label: "إنستاباي", hint: "تحويل على عنوان إنستاباي" },
  { key: "vodafone_cash", label: "فودافون كاش", hint: "تحويل على رقم المحفظة" },
  { key: "etisalat_cash", label: "اتصالات كاش", hint: "تحويل على رقم المحفظة" },
  { key: "paypal", label: "باي بال", hint: "بريد باي بال" },
  { key: "bank", label: "تحويل بنكي", hint: "رقم الحساب أو IBAN" },
  { key: "other", label: "طريقة تانية", hint: "" },
];

export function ensureWallet(userId: string) {
  const w = get<any>(`SELECT * FROM wallets WHERE user_id = ?`, userId);
  if (w) return w;
  run(`INSERT INTO wallets (user_id, balance_cents, updated_at) VALUES (?, 0, ?)`, userId, nowIso());
  return get<any>(`SELECT * FROM wallets WHERE user_id = ?`, userId);
}

export function balanceOf(userId: string): number {
  return Number(ensureWallet(userId)?.balance_cents ?? 0);
}

function post(userId: string, kind: string, amount: number, meta: {
  method_key?: string | null; method_label?: string | null; reference?: string | null;
  course_id?: string | null; order_id?: string | null; actor_user_id?: string | null; note?: string | null;
}) {
  const w = ensureWallet(userId);
  const next = Number(w.balance_cents) + amount;
  if (next < 0) return { ok: false as const, error: "الرصيد مش كفاية." };
  run(`UPDATE wallets SET balance_cents = ?, updated_at = ? WHERE user_id = ?`, next, nowIso(), userId);
  const tid = id("wtx");
  run(`INSERT INTO wallet_txns (id, user_id, kind, amount_cents, balance_after, method_key, method_label, reference, course_id, order_id, status, actor_user_id, note, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'posted', ?,?,?)`,
    tid, userId, kind, amount, next, meta.method_key ?? null, meta.method_label ?? null, meta.reference ?? null,
    meta.course_id ?? null, meta.order_id ?? null, meta.actor_user_id ?? null, meta.note ?? null, nowIso());
  return { ok: true as const, balance: next, txnId: tid };
}

export function creditWallet(userId: string, amountCents: number, meta: any = {}) {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return { ok: false as const, error: "المبلغ غلط." };
  return post(userId, "topup", Math.round(amountCents), meta);
}

/** الطرق الظاهرة: طرق المنصة + طرق المدرس، واللي مش متظبط ما يظهرش خالص */
export function visibleMethods(teacherUserId?: string | null) {
  // مفيش تمرير null للداتابيز: الاستعلام بيتبني على حسب وجود المدرس.
  const rows = teacherUserId
    ? all<any>(
      `SELECT * FROM wallet_methods WHERE is_active = 1
         AND (owner_kind = 'platform' OR owner_user_id = ?)
       ORDER BY owner_kind = 'platform', sort, created_at`, teacherUserId)
    : all<any>(
      `SELECT * FROM wallet_methods WHERE is_active = 1 AND owner_kind = 'platform'
       ORDER BY sort, created_at`);
  return rows.filter((m) => (m.account_value ?? "").trim().length > 0 || m.kind === "other");
}

export function allMethods() {
  return all<any>(`SELECT * FROM wallet_methods ORDER BY owner_kind = 'platform' DESC, sort, created_at`);
}

/** الاسم الظاهر بيتخزن من غير تطويل: التطويل بيخلي الكلمة تبان مش مفهومة على الخط الصغير. */
const plainLabel = (v?: string | null) => String(v ?? "").replace(/\u0640/g, "").trim();

export function upsertMethod(data: {
  id?: string; owner_user_id?: string | null; owner_kind?: string; kind: string; label: string;
  account_value?: string; instructions?: string; is_active?: number;
}) {
  const now = nowIso();
  if (data.id) {
    run(`UPDATE wallet_methods SET kind = ?, label = ?, account_value = ?, instructions = ?, is_active = ? WHERE id = ?`,
      data.kind, plainLabel(data.label), data.account_value ?? "", data.instructions ?? "", data.is_active ?? 1, data.id);
    return data.id;
  }
  const mid = id("wm");
  run(`INSERT INTO wallet_methods (id, owner_user_id, owner_kind, kind, label, account_value, instructions, is_active, sort, created_at)
       VALUES (?,?,?,?,?,?,?,?, 0, ?)`,
    mid, data.owner_user_id ?? null, data.owner_kind ?? "platform", data.kind, plainLabel(data.label),
    data.account_value ?? "", data.instructions ?? "", data.is_active ?? 1, now);
  return mid;
}

export function deleteMethod(methodId: string, ownerUserId: string | null) {
  if (ownerUserId) run(`DELETE FROM wallet_methods WHERE id = ? AND owner_user_id = ?`, methodId, ownerUserId);
  else run(`DELETE FROM wallet_methods WHERE id = ? AND owner_kind = 'platform'`, methodId);
}

export function requestTopup(userId: string, amountCents: number, methodId: string, reference: string, note: string, proofAssetId: string) {
  const m = get<any>(`SELECT * FROM wallet_methods WHERE id = ? AND is_active = 1`, methodId);
  if (!m) return { ok: false as const, error: "الطريقة دي مش متاحة." };
  // صورة التحويل إجبارية: الإدارة بتأكد الفلوس من الصورة، مش من رقم مكتوب.
  if (!proofAssetId) return { ok: false as const, error: "ارفع صورة التحويل الأول." };
  const amount = Math.round(Number(amountCents));
  if (!Number.isFinite(amount) || amount < 1000) return { ok: false as const, error: "أقل مبلغ للشحن 10 جنيه." };
  const tid = id("wtu");
  run(`INSERT INTO wallet_topups (id, user_id, amount_cents, method_id, method_label, reference, note, proof_asset_id, status, created_at)
       VALUES (?,?,?,?,?,?,?,?, 'pending', ?)`, tid, userId, amount, methodId, m.label, reference ?? "", note ?? "", proofAssetId, nowIso());
  return { ok: true as const, topupId: tid };
}

export function pendingTopups(scope: { kind: "admin" } | { kind: "teacher" | "academy"; ownerId: string }) {
  if (scope.kind === "admin") {
    return all<any>(`SELECT t.*, u.full_name AS student_name, u.phone AS student_phone
       FROM wallet_topups t JOIN users u ON u.id = t.user_id
      WHERE t.status = 'pending' ORDER BY t.created_at LIMIT 100`);
  }
  const col = scope.kind === "academy" ? "c.academy_user_id" : "c.teacher_user_id";
  return all<any>(`SELECT DISTINCT t.*, u.full_name AS student_name, u.phone AS student_phone
     FROM wallet_topups t JOIN users u ON u.id = t.user_id
     LEFT JOIN enrollments e ON e.student_user_id = t.user_id
     LEFT JOIN courses c ON c.id = e.course_id
    WHERE t.status = 'pending' AND ${col} = ?
    ORDER BY t.created_at LIMIT 100`, scope.ownerId);
}

export function approveTopup(topupId: string, actorId: string) {
  const t = get<any>(`SELECT * FROM wallet_topups WHERE id = ?`, topupId);
  if (!t || t.status !== "pending") return { ok: false as const, error: "الطلب مش موجود أو اتراجع." };
  const res = creditWallet(t.user_id, Number(t.amount_cents), {
    method_key: t.method_id, method_label: t.method_label, reference: t.reference,
    actor_user_id: actorId, note: "شحن محفظة مؤكد",
  });
  if (!res.ok) return res;
  run(`UPDATE wallet_topups SET status = 'approved', reviewed_by = ?, reviewed_at = ?, credited_txn_id = ? WHERE id = ?`,
    actorId, nowIso(), res.txnId, topupId);
  return { ok: true as const, balance: res.balance };
}

export function rejectTopup(topupId: string, actorId: string, reason: string) {
  run(`UPDATE wallet_topups SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, reject_reason = ? WHERE id = ? AND status = 'pending'`,
    actorId, nowIso(), reason ?? "", topupId);
  return { ok: true as const };
}

export function walletHistory(userId: string) {
  return all<any>(`SELECT * FROM wallet_txns WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`, userId);
}

export function myTopups(userId: string) {
  return all<any>(`SELECT * FROM wallet_topups WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`, userId);
}

/** الشراء من المحفظة: خصم فوري + تسجيل الطالب على طول */
export function buyCourseWithWallet(userId: string, courseId: string) {
  const course = get<any>(`SELECT * FROM courses WHERE id = ?`, courseId);
  if (!course) return { ok: false as const, error: "الكورس مش موجود." };
  const already = get<any>(`SELECT id FROM enrollments WHERE course_id = ? AND student_user_id = ? AND status = 'active'`, courseId, userId);
  if (already) return { ok: false as const, error: "انت مسجّل في الكورس ده بالفعل." };
  const price = course.pricing_type === "free" ? 0 : Number(course.price_cents ?? 0);
  if (price > 0 && balanceOf(userId) < price) {
    return { ok: false as const, error: "الرصيد مش كفاية. اشحن المحفظة الأول." };
  }
  const now = nowIso();
  const orderId = id("ord");
  run(`INSERT INTO subscription_orders (id, course_id, student_user_id, payment_method_id, amount_cents, status, reference, created_at, updated_at)
       VALUES (?,?,?,NULL,?, 'confirmed', ?, ?, ?)`,
    orderId, courseId, userId, price, `WALLET-${orderId}`, now, now);
  if (price > 0) {
    const res = post(userId, "purchase", -price, { course_id: courseId, order_id: orderId, method_label: "محفظة نِلِمّها", note: course.title });
    if (!res.ok) return res;
  }
  recordSale({ ownerId: course.teacher_user_id, courseId, orderId, studentId: userId, amountCents: price, source: "wallet" });
  run(`INSERT OR IGNORE INTO enrollments (id, course_id, student_user_id, status, source, starts_at, created_at)
       VALUES (?,?,?, 'active', 'wallet', ?, ?)`, id("enr"), courseId, userId, now, now);
  run(`INSERT INTO subscriptions (id, order_id, course_id, student_user_id, status, starts_at, created_at)
       VALUES (?,?,?,?, 'active', ?, ?)`, id("sub"), orderId, courseId, userId, now, now);
  return { ok: true as const, orderId };
}

/** مبيعات المدرس والمستحق له */
export function teacherMoney(ownerId: string, kind: "teacher" | "academy") {
  const col = kind === "academy" ? "c.academy_user_id" : "c.teacher_user_id";
  const sales = get<any>(
    `SELECT COUNT(*) AS n, COALESCE(SUM(t.amount_cents), 0) AS total
       FROM wallet_txns t JOIN courses c ON c.id = t.course_id
      WHERE t.kind = 'purchase' AND ${col} = ?`, ownerId);
  const paid = get<any>(
    `SELECT COALESCE(SUM(t.amount_cents), 0) AS total FROM wallet_txns t WHERE t.user_id = ? AND t.kind = 'payout'`, ownerId);
  const gross = Math.abs(Number(sales?.total ?? 0));
  const paidOut = Math.abs(Number(paid?.total ?? 0));
  return { count: Number(sales?.n ?? 0), gross, paidOut, owed: gross - paidOut };
}

/* ===== إعدادات الفلوس: كل رقم قابل للتعديل من لوحة الإدارة ===== */
export const MONEY_DEFAULTS = {
  commission_default: 5,        // % افتراضي على مبيعات المحفظة
  plan_free_courses: 1,
  plan_free_students: 50,
  plan_paid_price_cents: 19900,   // Pro
  plan_academy_price_cents: 49900, // Premium (الحقل قديم الاسم، بيستخدم لبريميوم)
  direct_monthly_cents: 19900,  // اشتراك شهري لو المدرس بيستلم على حسابه
};

export function moneySetting(key: keyof typeof MONEY_DEFAULTS): number {
  const row = get<any>(`SELECT value FROM app_settings WHERE key = ?`, `money.${key}`);
  const n = row ? Number(row.value) : NaN;
  return Number.isFinite(n) ? n : MONEY_DEFAULTS[key];
}

export function setMoneySetting(key: keyof typeof MONEY_DEFAULTS, value: number) {
  const v = String(Number(value) || 0);
  const row = get<any>(`SELECT key FROM app_settings WHERE key = ?`, `money.${key}`);
  if (row) run(`UPDATE app_settings SET value = ? WHERE key = ?`, v, `money.${key}`);
  else run(`INSERT INTO app_settings (key, value) VALUES (?, ?)`, `money.${key}`, v);
}

export function teacherMoneySettings(userId: string) {
  const row = get<any>(`SELECT * FROM money_settings WHERE user_id = ?`, userId);
  return {
    commission_rate: row?.commission_rate ?? moneySetting("commission_default"),
    plan: row?.plan ?? "free",
    monthly_fee_cents: row?.monthly_fee_cents ?? moneySetting("direct_monthly_cents"),
    direct_payments: row?.direct_payments ?? 0,
  };
}

export function setTeacherMoney(userId: string, patch: { commission_rate?: number | null; plan?: string | null; monthly_fee_cents?: number | null; direct_payments?: number | null }) {
  const now = nowIso();
  const row = get<any>(`SELECT user_id FROM money_settings WHERE user_id = ?`, userId);
  if (!row) {
    run(`INSERT INTO money_settings (user_id, commission_rate, plan, monthly_fee_cents, direct_payments, updated_at) VALUES (?,?,?,?,?,?)`,
      userId, patch.commission_rate ?? null, patch.plan ?? null, patch.monthly_fee_cents ?? null, patch.direct_payments ?? null, now);
    return;
  }
  run(`UPDATE money_settings SET commission_rate = COALESCE(?, commission_rate), plan = COALESCE(?, plan),
        monthly_fee_cents = COALESCE(?, monthly_fee_cents), direct_payments = COALESCE(?, direct_payments), updated_at = ?
        WHERE user_id = ?`,
    patch.commission_rate ?? null, patch.plan ?? null, patch.monthly_fee_cents ?? null, patch.direct_payments ?? null, now, userId);
}

/** مستحق المدرس بعد عمولة المنصة، مع سجل المدفوع له */
export function ownerLedger(ownerId: string, kind: "teacher" | "academy") {
  const col = kind === "academy" ? "c.academy_user_id" : "c.teacher_user_id";
  const rows = all<any>(
    `SELECT t.amount_cents, t.course_id, t.created_at, c.title AS course_title, u.full_name AS student_name
       FROM wallet_txns t JOIN courses c ON c.id = t.course_id JOIN users u ON u.id = t.user_id
      WHERE t.kind = 'purchase' AND ${col} = ?
      ORDER BY t.created_at DESC LIMIT 200`, ownerId);
  const rate = kind === "teacher" ? teacherMoneySettings(ownerId).commission_rate : moneySetting("commission_default");
  const gross = rows.reduce((s, r) => s + Math.abs(Number(r.amount_cents)), 0);
  const commission = Math.round((gross * rate) / 100);
  const paid = all<any>(`SELECT * FROM payouts WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 50`, ownerId);
  const paidOut = paid.reduce((s, p) => s + Number(p.amount_cents), 0);
  return { rows, gross, commission, rate, net: gross - commission, paidOut, owed: gross - commission - paidOut, payouts: paid };
}

export function recordPayout(ownerId: string, amountCents: number, methodLabel: string, reference: string, paidBy: string, note: string) {
  run(`INSERT INTO payouts (id, owner_user_id, amount_cents, method_label, reference, paid_by, note, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    id("pay"), ownerId, Math.round(amountCents), methodLabel, reference, paidBy, note, nowIso());
}

/** كل الاشتراكات كسجلات: طالب، كورس، سعر، مدرس، تاريخ، طريقة */
export function subscriptionRecords(limit = 100) {
  return all<any>(
    `SELECT o.id, o.amount_cents, o.status, o.reference, o.created_at,
            u.full_name AS student_name, u.phone AS student_phone,
            c.title AS course_title, t.full_name AS teacher_name,
            (SELECT t2.kind FROM wallet_txns t2 WHERE t2.order_id = o.id LIMIT 1) AS method_key
       FROM subscription_orders o
       JOIN users u ON u.id = o.student_user_id
       JOIN courses c ON c.id = o.course_id
       JOIN users t ON t.id = c.teacher_user_id
      WHERE o.status = 'confirmed'
      ORDER BY o.created_at DESC LIMIT ?`, limit);
}

/* ===== المبيعات والعمولة والتسوية ===== */
export function recordSale(args: { ownerId: string; courseId: string; orderId: string; studentId: string; amountCents: number; source: "direct" | "wallet" }) {
  const existing = get<any>(`SELECT id FROM sales WHERE order_id = ?`, args.orderId);
  if (existing) return existing.id;
  const rate = teacherMoneySettings(args.ownerId).commission_rate;
  const commission = Math.round((args.amountCents * rate) / 100);
  const sid = id("sal");
  run(`INSERT OR IGNORE INTO sales (id, owner_user_id, course_id, order_id, student_user_id, amount_cents, source, commission_rate, commission_cents, commission_status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    sid, args.ownerId, args.courseId, args.orderId, args.studentId, args.amountCents, args.source, rate, commission,
    args.source === "wallet" ? "settled" : "accrued", nowIso());
  // مستحق المنصة عند المدرس: عمولة الكورس تتسجل كفاتورة لها تاريخ استحقاق (30 يوم).
  try {
    if (commission > 0) {
      const dueAt = new Date(Date.now() + 30 * 864e5).toISOString();
      // عنوان البند بيتقري بالعربي: اسم الكورس واسم الطالب، مش معرّف الطلب.
      const courseTitle = get<any>(`SELECT title FROM courses WHERE id = ?`, args.courseId)?.title ?? "كورس";
      const studentName = get<any>(`SELECT full_name FROM users WHERE id = ?`, args.studentId)?.full_name ?? "طالب";
      const chargeTitle = `عمولة المنصة على بيع ${courseTitle} للطالب ${studentName}`;
      run(`INSERT INTO teacher_charges (id, teacher_user_id, kind, title, amount_cents, status, ref_id, note, created_at, due_at)
           VALUES (?,?, 'commission', ?, ?, 'unpaid', ?, NULL, ?, ?)`,
        id("tchg"), args.ownerId, chargeTitle, commission, sid, nowIso(), dueAt);
    }
  } catch { /* الجدول لسه مش موجود */ }
  return sid;
}

/** حساب المدرس: اللي ليه (من المحفظة) واللي عليه (عمولة الدفع المباشر) والصافي */
export function ownerStatement(ownerId: string) {
  const rows = all<any>(`SELECT * FROM sales WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 300`, ownerId);
  const walletGross = rows.filter((r) => r.source === "wallet").reduce((s, r) => s + Number(r.amount_cents), 0);
  const walletCommission = rows.filter((r) => r.source === "wallet").reduce((s, r) => s + Number(r.commission_cents), 0);
  const directGross = rows.filter((r) => r.source === "direct").reduce((s, r) => s + Number(r.amount_cents), 0);
  const directDebt = rows.filter((r) => r.source === "direct" && r.commission_status === "accrued")
    .reduce((s, r) => s + Number(r.commission_cents), 0);
  const payouts = all<any>(`SELECT * FROM payouts WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 50`, ownerId);
  const paidNet = payouts.reduce((s, p) => s + Number(p.net_cents || p.amount_cents), 0);
  const deducted = payouts.reduce((s, p) => s + Number(p.deduction_cents || 0), 0);
  const credit = walletGross - walletCommission;
  const owedToTeacher = credit - paidNet;
  const owedToPlatform = Math.max(0, directDebt - deducted);
  const net = owedToTeacher - owedToPlatform;
  return { rows, walletGross, walletCommission, directGross, directDebt, credit, paidNet, deducted, owedToTeacher, owedToPlatform, net, payouts };
}

/** تسوية: تحويل الصافي مع خصم المستحق، وتسجيل إشعار للمدرس */
export function settlePayout(args: {
  ownerId: string; deductionCents: number; method: string; reference: string; actorId: string; note: string;
}) {
  const st = ownerStatement(args.ownerId);
  const deduction = Math.max(0, Math.min(Math.round(args.deductionCents), st.owedToPlatform));
  const net = Math.max(0, Math.round(st.owedToTeacher - deduction));
  const pid = id("pay");
  run(`INSERT INTO payouts (id, owner_user_id, amount_cents, method_label, reference, paid_by, note, created_at, deduction_cents, net_cents)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    pid, args.ownerId, net, args.method, args.reference, args.actorId, args.note, nowIso(), deduction, net);
  if (deduction > 0) {
    let left = deduction;
    for (const r of st.rows.filter((x) => x.source === "direct" && x.commission_status === "accrued")) {
      if (left <= 0) break;
      left -= Number(r.commission_cents);
      run(`UPDATE sales SET commission_status = 'settled' WHERE id = ?`, r.id);
    }
  }
  const teacher = get<any>(`SELECT full_name FROM users WHERE id = ?`, args.ownerId);
  run(`INSERT INTO notifications (id, user_id, type, title, body, link, read_at, created_at)
       VALUES (?,?,?,?,?,?,NULL,?)`,
    id("ntf"), args.ownerId, "payout", "تم تسجيل تحويل مستحقاتك",
    `الصافي ${Math.round(net / 100)} ج.م${deduction ? ` بعد خصم ${Math.round(deduction / 100)} ج.م مستحقة للمنصة` : ""}، ${args.method || "تحويل"}${args.reference ? ` · ${args.reference}` : ""}.`,
    "/app/teacher/wallet", nowIso());
  return { ok: true as const, payoutId: pid, net, deduction };
}

export function confirmPayout(payoutId: string, ownerId: string) {
  run(`UPDATE payouts SET confirmed_at = ? WHERE id = ? AND owner_user_id = ?`, nowIso(), payoutId, ownerId);
}

export function payoutDay(): number {
  const row = get<any>(`SELECT value FROM app_settings WHERE key = 'money.payout_day'`);
  const n = row ? Number(row.value) : NaN;
  return Number.isFinite(n) && n >= 1 && n <= 28 ? n : 1;
}

export function setPayoutDay(day: number) {
  const v = String(Math.min(28, Math.max(1, Math.round(day))));
  const row = get<any>(`SELECT key FROM app_settings WHERE key = 'money.payout_day'`);
  if (row) run(`UPDATE app_settings SET value = ? WHERE key = ?`, v, "money.payout_day");
  else run(`INSERT INTO app_settings (key, value) VALUES (?, ?)`, "money.payout_day", v);
}

/** كل المدرسين بكشف واحد للصرف */
const TEACHERS_SQL = `SELECT u.id, u.full_name FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher' ORDER BY u.full_name LIMIT 100`;
const ADMIN_TOPUPS_SQL = `SELECT t.*, u.full_name AS student_name, u.phone AS student_phone
       FROM wallet_topups t JOIN users u ON u.id = t.user_id
      WHERE t.status = 'pending' ORDER BY t.created_at LIMIT 100`;
const ALL_METHODS_SQL = `SELECT * FROM wallet_methods ORDER BY owner_kind = 'platform' DESC, sort, created_at`;
const SUBS_SQL = `SELECT o.id, o.amount_cents, o.status, o.reference, o.created_at,
            u.full_name AS student_name, u.phone AS student_phone,
            c.title AS course_title, t.full_name AS teacher_name,
            (SELECT t2.kind FROM wallet_txns t2 WHERE t2.order_id = o.id LIMIT 1) AS method_key
       FROM subscription_orders o
       JOIN users u ON u.id = o.student_user_id
       JOIN courses c ON c.id = o.course_id
       JOIN users t ON t.id = c.teacher_user_id
      WHERE o.status = 'confirmed'
      ORDER BY o.created_at DESC LIMIT ?`;

/** حساب مستحقات المدرسين من صفوف مقروءة جاهزة، نفس أرقام ownerStatement بالحرف. */
function settleTeachers(teachers: any[], sales: any[], payouts: any[], moneyRows: any[], defaults: Record<string, number>) {
  // نفس حدود ownerStatement: آخر 300 عملية بيع وآخر 50 صرف لكل مدرس
  const byOwner = (rows: any[], id: string, cap: number) => rows.filter((r) => r.owner_user_id === id).slice(0, cap);
  const moneyById = new Map<string, any>(moneyRows.map((r) => [r.user_id, r]));
  return teachers.map((t) => {
    const s = byOwner(sales, t.id, 300);
    const p = byOwner(payouts, t.id, 50);
    const walletGross = s.filter((r) => r.source === "wallet").reduce((n, r) => n + Number(r.amount_cents), 0);
    const walletCommission = s.filter((r) => r.source === "wallet").reduce((n, r) => n + Number(r.commission_cents), 0);
    const directGross = s.filter((r) => r.source === "direct").reduce((n, r) => n + Number(r.amount_cents), 0);
    const directDebt = s.filter((r) => r.source === "direct" && r.commission_status === "accrued").reduce((n, r) => n + Number(r.commission_cents), 0);
    const paidNet = p.reduce((n, x) => n + Number(x.net_cents || x.amount_cents), 0);
    const deducted = p.reduce((n, x) => n + Number(x.deduction_cents || 0), 0);
    const credit = walletGross - walletCommission;
    const owedToTeacher = credit - paidNet;
    const owedToPlatform = Math.max(0, directDebt - deducted);
    const ms = moneyById.get(t.id);
    return {
      ...t, rows: s, payouts: p, walletGross, walletCommission, directGross, directDebt,
      credit, paidNet, deducted, owedToTeacher, owedToPlatform, net: owedToTeacher - owedToPlatform,
      rate: ms?.commission_rate ?? defaults.commission_default,
      plan: ms?.plan ?? "free",
    };
  });
}

/** كل أرقام صفحة فلوس الإدارة في رحلتين لقاعدة البيانات بدل رحلة لكل استعلام. */
export function adminWalletData() {
  const [teachers, topups, methods, subs, settings] = batch<any>([
    { sql: TEACHERS_SQL },
    { sql: ADMIN_TOPUPS_SQL },
    { sql: ALL_METHODS_SQL },
    { sql: SUBS_SQL, params: [60] },
    { sql: `SELECT key, value FROM app_settings` },
  ]);
  const map: Record<string, string> = {};
  for (const r of settings) map[r.key] = r.value;
  const num = (k: keyof typeof MONEY_DEFAULTS) => {
    const n = Number(map[`money.${k}`]);
    return Number.isFinite(n) ? n : MONEY_DEFAULTS[k];
  };
  const dayRaw = Number(map["money.payout_day"]);
  const payoutDayValue = Number.isFinite(dayRaw) && dayRaw >= 1 && dayRaw <= 28 ? dayRaw : 1;

  const ids = teachers.map((t: any) => t.id);
  let sales: any[] = [], payouts: any[] = [], moneyRows: any[] = [];
  if (ids.length) {
    const ph = ids.map(() => "?").join(",");
    [sales, payouts, moneyRows] = batch<any>([
      { sql: `SELECT * FROM sales WHERE owner_user_id IN (${ph}) ORDER BY created_at DESC`, params: ids },
      { sql: `SELECT * FROM payouts WHERE owner_user_id IN (${ph}) ORDER BY created_at DESC`, params: ids },
      { sql: `SELECT * FROM money_settings WHERE user_id IN (${ph})`, params: ids },
    ]);
  }
  const defaults: Record<string, number> = { commission_default: num("commission_default"), direct_monthly_cents: num("direct_monthly_cents") };
  return {
    topups,
    methods,
    subs,
    settlement: settleTeachers(teachers, sales, payouts, moneyRows, defaults),
    money: {
      commission_default: num("commission_default"),
      direct_monthly_cents: num("direct_monthly_cents"),
      plan_free_courses: num("plan_free_courses"),
      plan_free_students: num("plan_free_students"),
      plan_paid_price_cents: num("plan_paid_price_cents"),
      plan_academy_price_cents: num("plan_academy_price_cents"),
    },
    payoutDay: payoutDayValue,
  };
}

export function settlementList() {
  const [teachers] = batch<any>([{ sql: TEACHERS_SQL }]);
  if (!teachers.length) return [];
  const ids = teachers.map((t: any) => t.id);
  const ph = ids.map(() => "?").join(",");
  const [sales, payouts, moneyRows, settings] = batch<any>([
    { sql: `SELECT * FROM sales WHERE owner_user_id IN (${ph}) ORDER BY created_at DESC`, params: ids },
    { sql: `SELECT * FROM payouts WHERE owner_user_id IN (${ph}) ORDER BY created_at DESC`, params: ids },
    { sql: `SELECT * FROM money_settings WHERE user_id IN (${ph})`, params: ids },
    { sql: `SELECT key, value FROM app_settings` },
  ]);
  const map: Record<string, string> = {};
  for (const r of settings) map[r.key] = r.value;
  const defaults: Record<string, number> = {
    commission_default: Number.isFinite(Number(map["money.commission_default"])) ? Number(map["money.commission_default"]) : MONEY_DEFAULTS.commission_default,
    direct_monthly_cents: Number.isFinite(Number(map["money.direct_monthly_cents"])) ? Number(map["money.direct_monthly_cents"]) : MONEY_DEFAULTS.direct_monthly_cents,
  };
  return settleTeachers(teachers, sales, payouts, moneyRows, defaults);
}
