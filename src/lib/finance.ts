/**
 * الأرباح والمصروفات — كل رقم هنا ليه مصدر مكتوب، ومفيش رقم بيتحسب من غير تفسير.
 *
 * أرباح المدرس:
 *  - إيراد المبيعات = طلبات الاشتراك المؤكدة على كورساته (subscription_orders).
 *  - عمولة المنصة = بنود teacher_charges من نوع commission (بتتسجل وقت كل بيعة).
 *  - صافي بعد العمولة = الإيراد − العمولة.
 *  - مصروفات على المدرس = بنود teacher_charges من نوع storage (اشتراكات التخزين وباقات الرسايل).
 *  - الصافي = صافي بعد العمولة − المصروفات.
 *
 * أرباح المنصة:
 *  - إيراد المنصة = العمولات + اشتراكات التخزين/الرسايل (نفس البنود، من ناحية المنصة).
 *  - تكلفة المنصة = تكلفة كل اشتراك معتمد (plans.cost_cents) + تكلفة الوحدات المستهلكة.
 *  - الربح = الإيراد − التكلفة.
 */
import { all, get } from "./db";
import { countN } from "./format";

const sum = (rows: any[], key = "amount_cents") => rows.reduce((a, r) => a + Number(r[key] ?? 0), 0);

export function teacherFinance(teacherUserId: string) {
  const orders = all<any>(
    `SELECT o.id, o.status, o.amount_cents, o.created_at, c.title AS course_title
       FROM subscription_orders o JOIN courses c ON c.id = o.course_id
      WHERE c.teacher_user_id = ? ORDER BY o.created_at DESC`, teacherUserId);
  const charges = all<any>(
    `SELECT id, kind, title, amount_cents, status, created_at, due_at FROM teacher_charges
      WHERE teacher_user_id = ? ORDER BY created_at DESC`, teacherUserId);

  const confirmed = orders.filter((o) => o.status === "confirmed");
  const pending = orders.filter((o) => ["awaiting_payment", "proof_uploaded", "under_review"].includes(o.status));
  const revenue = sum(confirmed);
  const commissionRows = charges.filter((c) => c.kind === "commission");
  const expenseRows = charges.filter((c) => c.kind !== "commission");
  const commission = sum(commissionRows);
  const expenses = sum(expenseRows);
  const netAfterCommission = revenue - commission;
  const net = netAfterCommission - expenses;
  const unpaid = sum(charges.filter((c) => c.status === "unpaid"));
  const paid = sum(charges.filter((c) => c.status === "paid"));

  return {
    revenue, commission, netAfterCommission, expenses, net,
    unpaid, paid, ordersCount: confirmed.length, pendingCount: pending.length,
    pendingAmount: sum(pending),
    lines: [
      { label: "إيراد المبيعات المؤكدة", amount: revenue, why: `${countN(confirmed.length, "order")} متأكد على كورساتك` },
      { label: "عمولة المنصة على المبيعات", amount: -commission, why: `${countN(commissionRows.length, "charge")} عمولة اتسجلت وقت البيع` },
      { label: "اشتراكاتك وباقاتك", amount: -expenses, why: `${countN(expenseRows.length, "charge")} اشتراك تخزين أو باقة رسايل` },
    ],
    commissionRows, expenseRows, orders,
  };
}

export function platformFinance() {
  const charges = all<any>(`SELECT id, kind, title, amount_cents, status, created_at, ref_id FROM teacher_charges`);
  const commission = sum(charges.filter((c) => c.kind === "commission"));
  const subscriptions = sum(charges.filter((c) => c.kind !== "commission"));
  const revenue = commission + subscriptions;

  // التكلفة: تكلفة الخطة لكل اشتراك معتمد + تكلفة الوحدات المستهلكة من أرصدة الرسايل.
  const subs = all<any>(
    `SELECT ts.id, ts.plan_id, p.name_ar, p.cost_cents, p.unit_cost_cents, p.units_included
       FROM teacher_storage ts LEFT JOIN plans p ON p.id = ts.plan_id`);
  const planCost = subs.reduce((a, r) => a + Number(r.cost_cents ?? 0), 0);
  const credits = all<any>(
    `SELECT mc.channel, mc.units_used, p.unit_cost_cents
       FROM message_credits mc LEFT JOIN plans p ON p.id = mc.plan_id`);
  const unitsCost = credits.reduce((a: number, r: any) => a + Number(r.units_used ?? 0) * Number(r.unit_cost_cents ?? 0), 0);
  // مصروفات مسجّلة يدويًا من فواتير المزودين الفعلية.
  let manualExpenses: any[] = [];
  try { manualExpenses = all<any>(`SELECT id, label, amount_cents, provider_key, spent_at, note FROM platform_expenses ORDER BY spent_at DESC`); } catch { manualExpenses = []; }
  const manualCost = sum(manualExpenses);
  const cost = planCost + unitsCost + manualCost;

  return {
    revenue, commission, subscriptions, cost, planCost, unitsCost, manualCost, manualExpenses,
    profit: revenue - cost,
    unpaidTotal: sum(charges.filter((c) => c.status === "unpaid")),
    lines: [
      { label: "عمولات المنصة", amount: commission, why: `${countN(charges.filter((c) => c.kind === "commission").length, "charge")} عمولة` },
      { label: "اشتراكات وباقات كل المدرسين", amount: subscriptions, why: `${countN(charges.filter((c) => c.kind !== "commission").length, "charge")} اشتراك على مستوى المنصة` },
      { label: "تكلفة الخطط المشتراة", amount: -planCost, why: `${countN(subs.length, "subscription")} معتمد، بتكلفة الخطة المحفوظة` },
      { label: "تكلفة وحدات الرسايل المستهلكة", amount: -unitsCost, why: `${countN(credits.length, "order")} رصيد، بالوحدات المستخدمة` },
      { label: "مصروفات مسجّلة من الفواتير", amount: -manualCost, why: manualExpenses.length ? `${countN(manualExpenses.length, "charge")} مصروف اتسجل بتاريخه` : "مفيش مصروفات مسجلة لسه" },
    ],
  };
}

export function teacherFinanceExists(teacherUserId: string) {
  return !!get(`SELECT 1 AS x FROM users WHERE id = ?`, teacherUserId);
}
