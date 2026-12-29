import { all, batch, get } from "./db";
import { agree, countN, countPhrase, fmtDate, keep, money } from "./format";
import { ar, num as numFmt } from "./format";

/**
 * إحصائيات حقيقية محسوبة من جداول المنصة نفسها.
 * كل رقم هنا جاي من استعلام على البيانات، مفيش رقم مكتوب بالإيد.
 */

export type PeriodKey = "7" | "30" | "90" | "all";

export const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: "7", label: "7 أيام" },
  { key: "30", label: "30 يوم" },
  { key: "90", label: "90 يوم" },
  { key: "all", label: "من البداية" },
];

export function parsePeriod(raw?: string): PeriodKey {
  return raw === "7" || raw === "30" || raw === "90" || raw === "all" ? raw : "30";
}

const DAY = 864e5;
const AR_NUM: Record<PeriodKey, string> = { "7": "7", "30": "30", "90": "90", all: "" };

export type Period = { key: PeriodKey; from: string | null; label: string; rangeLabel: string };

export function periodOf(key: PeriodKey): Period {
  const days = key === "all" ? null : Number(key);
  const from = days ? new Date(Date.now() - days * DAY).toISOString() : null;
  return {
    key,
    from,
    label: days ? `آخر ${countN(days, "day")}` : "من البداية",
    rangeLabel: from ? `من ${fmtDate(from)} لحد النهارده` : "كل اللي اتسجل من أول يوم",
  };
}

/* ===== الرسوم الزمنية ===== */

export type Bar = { label: string; value: number };

function dayLabel(ms: number) {
  const d = new Date(ms);
  return `${ar(d.getUTCDate())}/${ar(d.getUTCMonth() + 1)}`;
}

function buckets(key: PeriodKey) {
  const today = Math.floor(Date.now() / DAY) * DAY;
  if (key === "7" || key === "30") {
    const n = key === "7" ? 7 : 30;
    return Array.from({ length: n }, (_, i) => {
      const s = today - (n - 1 - i) * DAY;
      return { start: s, end: s + DAY, label: dayLabel(s) };
    });
  }
  const weeks = key === "90" ? 13 : 8;
  return Array.from({ length: weeks }, (_, i) => {
    const s = today - ((weeks - 1 - i) * 7 + 6) * DAY;
    return { start: s, end: s + 7 * DAY, label: dayLabel(s) };
  });
}

export function toSeries(rows: { d: string; v: number }[], key: PeriodKey): Bar[] {
  const bs = buckets(key);
  return bs.map((b) => ({
    label: b.label,
    value: rows.reduce((sum, r) => {
      const t = Date.parse(`${r.d}T00:00:00Z`);
      return Number.isNaN(t) ? sum : t >= b.start && t < b.end ? sum + Number(r.v) : sum;
    }, 0),
  }));
}

/* ===== أشكال العرض ===== */

export type IconKey =
  | "students" | "money" | "attempts" | "check" | "clock" | "course" | "trend"
  | "users" | "ticket" | "flag" | "play" | "alert" | "branch" | "teacher";

export type Tile = { label: string; value: string; hint?: string; href?: string; icon: IconKey };
export type Series = { title: string; unit: string; bars: Bar[]; total: number; hint?: string };
export type TableRow = { title: string; href?: string; cells: string[] };
export type Breakdown = { title: string; items: { label: string; value: number }[]; href?: string };

export type StatsPayload = {
  title: string;
  sub: string;
  period: PeriodKey;
  periodLabel: string;
  rangeLabel: string;
  note: string;
  tiles: Tile[];
  series: Series[];
  table: { title: string; headers: string[]; rows: TableRow[]; empty: string; action?: { href: string; label: string } };
  breakdowns: Breakdown[];
};

// أرقام عربية-هندية زي باقي المنصة (كانت مفروضة لاتينية بالـ-u-nu-latn)
const num = (n: number) => ar(n);
const score = (avg: number | null | undefined) => (avg == null ? "غير محدد" : `\u2066${numFmt(Math.round(Number(avg)))}%\u2069`);

/* ===== جوهر الحساب لأي نطاق ===== */

type ScopeRow = { id: string; title: string; status: string };

function scopeAggregates(courseIds: string[] | null, p: Period) {
  const scoped = courseIds !== null;
  const ids = courseIds ?? [];
  const ph = ids.map(() => "?").join(",");
  const hasFrom = !!p.from;
  const from = p.from ?? "";

  const enrollFilter = scoped ? `AND course_id IN (${ph})` : "";
  const activeStudents = scoped
    ? get<{ c: number }>(`SELECT COUNT(DISTINCT student_user_id) c FROM enrollments WHERE status='active' ${enrollFilter}`, ...ids)?.c ?? 0
    : get<{ c: number }>(`SELECT COUNT(DISTINCT student_user_id) c FROM enrollments WHERE status='active'`)?.c ?? 0;

  const newStudents = scoped
    ? get<{ c: number }>(`SELECT COUNT(DISTINCT student_user_id) c FROM enrollments WHERE 1=1 ${enrollFilter} ${hasFrom ? "AND created_at >= ?" : ""}`, ...ids, ...(hasFrom ? [from] : []))?.c ?? 0
    : get<{ c: number }>(`SELECT COUNT(DISTINCT student_user_id) c FROM enrollments WHERE 1=1 ${hasFrom ? "AND created_at >= ?" : ""}`, ...(hasFrom ? [from] : []))?.c ?? 0;

  const attemptFilter = scoped ? `AND a.course_id IN (${ph})` : "";
  const attemptWhere = `WHERE at.status <> 'in_progress' ${attemptFilter} ${hasFrom ? "AND at.submitted_at >= ?" : ""}`;
  const attemptParams = [...(scoped ? ids : []), ...(hasFrom ? [from] : [])];
  const attempts = get<{ c: number; avg: number | null }>(
    `SELECT COUNT(*) c, AVG(at.score * 100.0 / NULLIF(at.max_score,0)) avg
     FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id ${attemptWhere}`,
    ...attemptParams
  );
  const graded = get<{ c: number }>(
    `SELECT COUNT(*) c FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id ${attemptWhere} AND at.status = 'graded'`,
    ...attemptParams
  )?.c ?? 0;

  const orderFilter = scoped ? `AND course_id IN (${ph})` : "";
  const revenue = get<{ s: number; c: number }>(
    `SELECT COALESCE(SUM(amount_cents),0) s, COUNT(*) c FROM subscription_orders
     WHERE status = 'confirmed' ${orderFilter} ${hasFrom ? "AND updated_at >= ?" : ""}`,
    ...(scoped ? ids : []), ...(hasFrom ? [from] : [])
  );
  const revenueAll = get<{ s: number }>(
    `SELECT COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE status='confirmed' ${orderFilter}`,
    ...(scoped ? ids : [])
  )?.s ?? 0;

  const pendingOrders = get<{ c: number }>(
    `SELECT COUNT(*) c FROM subscription_orders WHERE status IN ('proof_uploaded','under_review') ${orderFilter}`,
    ...(scoped ? ids : [])
  )?.c ?? 0;

  const viewsFilter = scoped ? `AND cu.course_id IN (${ph})` : "";
  const views = get<{ c: number }>(
    `SELECT COUNT(*) c FROM content_completions cc
     JOIN content_items ci ON ci.id = cc.content_item_id
     JOIN lecture_sections ls ON ls.id = ci.section_id
     JOIN lectures l ON l.id = ls.lecture_id
     JOIN course_units cu ON cu.id = l.unit_id
     WHERE 1=1 ${viewsFilter} ${hasFrom ? "AND cc.completed_at >= ?" : ""}`,
    ...(scoped ? ids : []), ...(hasFrom ? [from] : [])
  )?.c ?? 0;

  // سلاسل يومية
  const enrollDays = scoped
    ? all<{ d: string; v: number }>(`SELECT substr(created_at,1,10) d, COUNT(DISTINCT student_user_id) v FROM enrollments WHERE 1=1 ${enrollFilter} ${hasFrom ? "AND created_at >= ?" : ""} GROUP BY d`, ...ids, ...(hasFrom ? [from] : []))
    : all<{ d: string; v: number }>(`SELECT substr(created_at,1,10) d, COUNT(DISTINCT student_user_id) v FROM enrollments WHERE 1=1 ${hasFrom ? "AND created_at >= ?" : ""} GROUP BY d`, ...(hasFrom ? [from] : []));

  const attemptDays = all<{ d: string; v: number }>(
    `SELECT substr(at.submitted_at,1,10) d, COUNT(*) v
     FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
     ${attemptWhere} AND at.submitted_at IS NOT NULL GROUP BY d`,
    ...attemptParams
  );

  const orderBreakdown = scoped
    ? all<{ status: string; c: number }>(`SELECT status, COUNT(*) c FROM subscription_orders WHERE 1=1 ${orderFilter} GROUP BY status`, ...ids)
    : all<{ status: string; c: number }>(`SELECT status, COUNT(*) c FROM subscription_orders GROUP BY status`);

  return {
    activeStudents, newStudents,
    attempts: attempts?.c ?? 0,
    avgScore: attempts?.avg ?? null,
    graded, views,
    revenue: revenue?.s ?? 0,
    paidOrders: revenue?.c ?? 0,
    revenueAll, pendingOrders,
    enrollDays, attemptDays, orderBreakdown,
  };
}

function courseTable(courseIds: string[] | null, p: Period, rows: ScopeRow[], hrefBase: string): TableRow[] {
  const scoped = courseIds !== null;
  const ids = courseIds ?? [];
  const ph = ids.map(() => "?").join(",");
  const from = p.from;
  const hasFrom = !!from;
  const f = from ?? "";

  const enroll = new Map<string, number>();
  const attempt = new Map<string, { n: number; avg: number | null }>();
  const revenue = new Map<string, number>();
  const views = new Map<string, number>();

  if (!scoped || ids.length) {
    const eRows = scoped
      ? all<{ course_id: string; n: number }>(`SELECT course_id, COUNT(*) n FROM enrollments WHERE status='active' AND course_id IN (${ph}) GROUP BY course_id`, ...ids)
      : all<{ course_id: string; n: number }>(`SELECT course_id, COUNT(*) n FROM enrollments WHERE status='active' GROUP BY course_id`);
    eRows.forEach((r) => enroll.set(r.course_id, r.n));

    const aRows = scoped
      ? all<{ course_id: string; n: number; avg: number | null }>(
          `SELECT a.course_id, COUNT(*) n, AVG(at.score*100.0/NULLIF(at.max_score,0)) avg
           FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
           WHERE at.status <> 'in_progress' AND a.course_id IN (${ph}) ${hasFrom ? "AND at.submitted_at >= ?" : ""}
           GROUP BY a.course_id`, ...ids, ...(hasFrom ? [f] : []))
      : all<{ course_id: string; n: number; avg: number | null }>(
          `SELECT a.course_id, COUNT(*) n, AVG(at.score*100.0/NULLIF(at.max_score,0)) avg
           FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
           WHERE at.status <> 'in_progress' ${hasFrom ? "AND at.submitted_at >= ?" : ""}
           GROUP BY a.course_id`, ...(hasFrom ? [f] : []));
    aRows.forEach((r) => attempt.set(r.course_id, { n: r.n, avg: r.avg }));

    const oRows = scoped
      ? all<{ course_id: string; s: number }>(`SELECT course_id, COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE status='confirmed' AND course_id IN (${ph}) ${hasFrom ? "AND updated_at >= ?" : ""} GROUP BY course_id`, ...ids, ...(hasFrom ? [f] : []))
      : all<{ course_id: string; s: number }>(`SELECT course_id, COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE status='confirmed' ${hasFrom ? "AND updated_at >= ?" : ""} GROUP BY course_id`, ...(hasFrom ? [f] : []));
    oRows.forEach((r) => revenue.set(r.course_id, r.s));

    const vRows = scoped
      ? all<{ course_id: string; n: number }>(
          `SELECT cu.course_id course_id, COUNT(*) n FROM content_completions cc
           JOIN content_items ci ON ci.id = cc.content_item_id
           JOIN lecture_sections ls ON ls.id = ci.section_id
           JOIN lectures l ON l.id = ls.lecture_id
           JOIN course_units cu ON cu.id = l.unit_id
           WHERE cu.course_id IN (${ph}) ${hasFrom ? "AND cc.completed_at >= ?" : ""}
           GROUP BY cu.course_id`, ...ids, ...(hasFrom ? [f] : []))
      : all<{ course_id: string; n: number }>(
          `SELECT cu.course_id course_id, COUNT(*) n FROM content_completions cc
           JOIN content_items ci ON ci.id = cc.content_item_id
           JOIN lecture_sections ls ON ls.id = ci.section_id
           JOIN lectures l ON l.id = ls.lecture_id
           JOIN course_units cu ON cu.id = l.unit_id
           ${hasFrom ? "WHERE cc.completed_at >= ?" : ""}
           GROUP BY cu.course_id`, ...(hasFrom ? [f] : []));
    vRows.forEach((r) => views.set(r.course_id, r.n));
  }

  return rows.map((c) => {
    const a = attempt.get(c.id);
    return {
      title: c.title,
      href: `${hrefBase}/${c.id}`,
      cells: [num(enroll.get(c.id) ?? 0), num(a?.n ?? 0), score(a?.avg), money(revenue.get(c.id) ?? 0), num(views.get(c.id) ?? 0)],
    };
  });
}

export const COURSE_HEADERS = ["الطلاب", "واجبات مستلمة", "متوسط الدرجة", "الإيراد", "دروس اتشاهدت"];

/* ===== نطاق المدرس ===== */

export function teacherStats(userId: string, key: PeriodKey): StatsPayload {
  const p = periodOf(key);
  const courses = all<ScopeRow & { status: string }>(
    `SELECT id, title, status FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, userId
  );
  const ids = courses.map((c) => c.id);
  const agg = scopeAggregates(ids, p);

  const atRisk = ids.length
    ? get<{ c: number }>(
        `SELECT COUNT(*) c FROM (
           SELECT at.student_user_id FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
           WHERE a.course_id IN (${ids.map(() => "?").join(",")}) AND at.status <> 'in_progress'
           GROUP BY at.student_user_id HAVING AVG(at.score * 100.0 / NULLIF(at.max_score,0)) < 60
         )`, ...ids)?.c ?? 0
    : 0;

  const published = courses.filter((c) => c.status === "published").length;
  const table = courseTable(ids, p, courses, "/app/teacher/courses");

  return {
    title: "الإحصائيات",
    sub: "أرقام كورساتك محسوبة من بيانات الطلاب والواجبات والاشتراكات",
    period: key,
    periodLabel: p.label,
    rangeLabel: p.rangeLabel,
    note: "الأرقام بتتحدث مع كل تسليم واشتراك، مفيش رقم ثابت مكتوب.",
    tiles: [
      { label: agree(agg.activeStudents, { one: "طالب نشط", two: "طالبان نشطان", few: "طلاب نشطين", many: "طالبًا نشطًا" }), value: num(agg.activeStudents), hint: "على كل كورساتك", href: "/app/teacher/students", icon: "students" },
      { label: `طلاب جداد · ${keep(p.label)}`, value: num(agg.newStudents), hint: "اشتراك جديد في الفترة", href: "/app/teacher/students", icon: "users" },
      { label: `${agree(agg.attempts, { one: "واجب مستلم", two: "واجبان مستلمان", few: "واجبات مستلمة", many: "واجبًا مستلمًا" })} · ${keep(p.label)}`, value: num(agg.attempts), hint: `${num(agg.graded)} مصححة`, href: "/app/teacher/courses", icon: "attempts" },
      { label: `متوسط الدرجات · ${keep(p.label)}`, value: score(agg.avgScore), hint: "من الواجبات المستلمة", icon: "trend" },
      { label: `إيراد مؤكد · ${keep(p.label)}`, value: money(agg.revenue), hint: `${countN(agg.paidOrders, "subscription")}`, href: "/app/teacher/orders", icon: "money" },
      { label: "إجمالي الإيراد", value: money(agg.revenueAll), hint: "من أول يوم", href: "/app/teacher/orders", icon: "money" },
      { label: "طلبات مستنية", value: num(agg.pendingOrders), hint: "إثبات دفع محتاج مراجعة", href: "/app/teacher/orders", icon: "clock" },
      { label: "كورسات منشورة", value: num(published), hint: `من ${countPhrase(courses.length, "course")}`, href: "/app/teacher/courses", icon: "course" },
      { label: "دروس اتشاهدت", value: num(agg.views), hint: `${keep(p.label)}`, icon: "play" },
      { label: "طلاب محتاجين متابعة", value: num(atRisk), hint: "متوسطهم أقل من 60", href: "/app/teacher/students?seg=behind", icon: "alert" },
    ],
    series: [
      { title: "واجبات مستلمة", unit: "تسليم", bars: toSeries(agg.attemptDays, key), total: agg.attempts },
      { title: "طلاب جداد", unit: "اشتراك", bars: toSeries(agg.enrollDays, key), total: agg.newStudents },
    ],
    table: {
      title: "تفصيل الكورسات",
      headers: COURSE_HEADERS,
      rows: table,
      empty: "لسه مفيش كورسات على حسابك.",
      action: { href: "/app/teacher/courses", label: "إدارة الكورسات" },
    },
    breakdowns: [
      { title: "حالة طلبات الاشتراك", items: agg.orderBreakdown.map((r: any) => ({ label: r.status, value: r.c })), href: "/app/teacher/orders" },
    ],
  };
}

/* ===== نطاق الأكاديمية ===== */

export function academyStats(userId: string, key: PeriodKey): StatsPayload {
  const p = periodOf(key);
  const courses = all<ScopeRow>(
    `SELECT id, title, status FROM courses WHERE academy_user_id = ? OR teacher_user_id = ? ORDER BY created_at DESC`, userId, userId
  );
  const ids = courses.map((c) => c.id);
  const agg = scopeAggregates(ids, p);
  const branches = get<{ c: number }>(`SELECT COUNT(*) c FROM academy_branches WHERE academy_user_id = ?`, userId)?.c ?? 0;
  const teachers = ids.length
    ? get<{ c: number }>(`SELECT COUNT(DISTINCT teacher_user_id) c FROM courses WHERE id IN (${ids.map(() => "?").join(",")})`, ...ids)?.c ?? 0
    : 0;
  const members = get<{ c: number }>(`SELECT COUNT(*) c FROM academy_members WHERE academy_user_id = ?`, userId)?.c ?? 0;
  const table = courseTable(ids, p, courses, "/app/teacher/courses");

  return {
    title: "إحصائيات الأكاديمية",
    sub: "أداء الفروع والكورسات والمدرسين في مكان واحد",
    period: key,
    periodLabel: p.label,
    rangeLabel: p.rangeLabel,
    note: "الأرقام محسوبة من اشتراكات وواجبات الطلاب الفعليين.",
    tiles: [
      { label: "طلاب نشطين", value: num(agg.activeStudents), hint: "على كورسات الأكاديمية", href: "/app/academy/courses", icon: "students" },
      { label: `طلاب جداد · ${keep(p.label)}`, value: num(agg.newStudents), hint: "اشتراك جديد", icon: "users" },
      { label: `إيراد مؤكد · ${keep(p.label)}`, value: money(agg.revenue), hint: `${countN(agg.paidOrders, "subscription")}`, href: "/app/academy/orders", icon: "money" },
      { label: "إجمالي الإيراد", value: money(agg.revenueAll), hint: "من أول يوم", href: "/app/academy/orders", icon: "money" },
      { label: `واجبات مستلمة · ${keep(p.label)}`, value: num(agg.attempts), hint: `${num(agg.graded)} مصححة`, icon: "attempts" },
      { label: `متوسط الدرجات · ${keep(p.label)}`, value: score(agg.avgScore), icon: "trend" },
      { label: "كورسات", value: `${num(courses.length)}`, hint: `${num(courses.filter((c) => c.status === "published").length)} منشور`, href: "/app/academy/courses", icon: "course" },
      { label: "فروع", value: num(branches), hint: "فروع مسجلة", href: "/app/academy/branches", icon: "branch" },
      { label: "مدرسين", value: num(teachers), hint: "بينشروا على كورساتك", icon: "teacher" },
      { label: "فريق الأكاديمية", value: num(members), hint: "أعضاء بصلاحيات", icon: "users" },
      { label: "طلبات مستنية", value: num(agg.pendingOrders), hint: "إثبات دفع للمراجعة", href: "/app/academy/orders", icon: "clock" },
    ],
    series: [
      { title: "طلاب جداد", unit: "اشتراك", bars: toSeries(agg.enrollDays, key), total: agg.newStudents },
      { title: "واجبات مستلمة", unit: "تسليم", bars: toSeries(agg.attemptDays, key), total: agg.attempts },
    ],
    table: {
      title: "تفصيل الكورسات",
      headers: COURSE_HEADERS,
      rows: table,
      empty: "لسه مفيش كورسات على الأكاديمية.",
      action: { href: "/app/academy/courses", label: "كورسات الأكاديمية" },
    },
    breakdowns: [
      { title: "حالة طلبات الاشتراك", items: agg.orderBreakdown.map((r) => ({ label: r.status, value: r.c })), href: "/app/academy/orders" },
    ],
  };
}

/* ===== نطاق المنصة (الإدارة) ===== */

export function platformStats(key: PeriodKey): StatsPayload {
  const p = periodOf(key);
  const hasFrom = !!p.from;
  const f = p.from ?? "";
  // كل أرقام الصفحة في خمس استعلامات بدل ~23. Turso بينفّذ الاستعلامات ورا بعض،
  // فالفايدة الحقيقية في تقليل عددها نفسه مش في لمّها في رحلة واحدة.
  const andFrom = (col: string) => (hasFrom ? `AND ${col} >= ?` : "");
  const fp = hasFrom ? [f] : [];

  const [counterRows, breakdownRows, seriesRows, courseRows, courseMetricRows] = batch<any>([
    {
      sql: `SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM users WHERE 1=1 ${andFrom("created_at")}) AS new_users,
        (SELECT COUNT(DISTINCT student_user_id) FROM enrollments WHERE status='active') AS active_students,
        (SELECT COUNT(DISTINCT student_user_id) FROM enrollments WHERE 1=1 ${andFrom("created_at")}) AS new_students,
        (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id WHERE at.status <> 'in_progress' ${andFrom("at.submitted_at")}) AS attempts,
        (SELECT AVG(at.score * 100.0 / NULLIF(at.max_score,0)) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id WHERE at.status <> 'in_progress' ${andFrom("at.submitted_at")}) AS avg_score,
        (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id WHERE at.status = 'graded' ${andFrom("at.submitted_at")}) AS graded,
        (SELECT COUNT(*) FROM content_completions cc
           JOIN content_items ci ON ci.id = cc.content_item_id
           JOIN lecture_sections ls ON ls.id = ci.section_id
           JOIN lectures l ON l.id = ls.lecture_id
           JOIN course_units cu ON cu.id = l.unit_id
          WHERE 1=1 ${andFrom("cc.completed_at")}) AS views,
        (SELECT COALESCE(SUM(amount_cents),0) FROM subscription_orders WHERE status='confirmed' ${andFrom("updated_at")}) AS revenue,
        (SELECT COUNT(*) FROM subscription_orders WHERE status='confirmed' ${andFrom("updated_at")}) AS paid_orders,
        (SELECT COALESCE(SUM(amount_cents),0) FROM subscription_orders WHERE status='confirmed') AS revenue_all,
        (SELECT COUNT(*) FROM subscription_orders WHERE status IN ('proof_uploaded','under_review')) AS pending_orders,
        (SELECT COUNT(*) FROM verification_requests WHERE status='pending') AS queue,
        (SELECT COUNT(*) FROM support_tickets WHERE status IN ('new','in_review','waiting_user','escalated')) AS tickets_open`,
      params: [...fp, ...fp, ...fp, ...fp, ...fp, ...fp, ...fp, ...fp],
    },
    {
      sql: `SELECT 'role' AS kind, role AS label, COUNT(*) AS c FROM user_roles GROUP BY role
            UNION ALL SELECT 'course', status, COUNT(*) FROM courses GROUP BY status
            UNION ALL SELECT 'ticket', status, COUNT(*) FROM support_tickets GROUP BY status
            UNION ALL SELECT 'order', status, COUNT(*) FROM subscription_orders GROUP BY status`,
      params: [],
    },
    {
      sql: `SELECT 'user' AS kind, substr(created_at,1,10) AS d, COUNT(*) AS v FROM users WHERE 1=1 ${andFrom("created_at")} GROUP BY d
            UNION ALL SELECT 'enroll', substr(created_at,1,10), COUNT(*) FROM enrollments WHERE 1=1 ${andFrom("created_at")} GROUP BY 2
            UNION ALL SELECT 'attempt', substr(at.submitted_at,1,10), COUNT(*)
              FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
             WHERE at.status <> 'in_progress' ${andFrom("at.submitted_at")} AND at.submitted_at IS NOT NULL GROUP BY 2`,
      params: [...fp, ...fp, ...fp],
    },
    { sql: `SELECT id, title, status FROM courses ORDER BY created_at DESC LIMIT 40`, params: [] },
    {
      sql: `SELECT 'enroll' AS kind, course_id, COUNT(*) AS n, NULL AS avg FROM enrollments WHERE status='active' GROUP BY course_id
            UNION ALL SELECT 'attempt', a.course_id, COUNT(*), AVG(at.score*100.0/NULLIF(at.max_score,0))
              FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
             WHERE at.status <> 'in_progress' ${andFrom("at.submitted_at")} GROUP BY a.course_id
            UNION ALL SELECT 'revenue', course_id, COALESCE(SUM(amount_cents),0), NULL FROM subscription_orders
             WHERE status='confirmed' ${andFrom("updated_at")} GROUP BY course_id
            UNION ALL SELECT 'views', cu.course_id, COUNT(*), NULL
              FROM content_completions cc
              JOIN content_items ci ON ci.id = cc.content_item_id
              JOIN lecture_sections ls ON ls.id = ci.section_id
              JOIN lectures l ON l.id = ls.lecture_id
              JOIN course_units cu ON cu.id = l.unit_id
             WHERE 1=1 ${andFrom("cc.completed_at")} GROUP BY cu.course_id`,
      params: [...fp, ...fp, ...fp],
    },
  ]);

  const c: any = counterRows[0] ?? {};
  const pick = (kind: string) => breakdownRows.filter((r: any) => r.kind === kind).map((r: any) => ({ status: r.label, c: Number(r.c) }));
  const series = (kind: string) => seriesRows.filter((r: any) => r.kind === kind).map((r: any) => ({ d: r.d, v: Number(r.v) }));

  // أسماء الأدوار بالعربي: بعض الصفوف في الإحصائيات محفوظة بمفتاح الدور.
  const ROLE_AR: Record<string, string> = {
    student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس",
    admin: "إدارة", support: "دعم", freelancer: "فريلانسر", academy: "أكاديمية",
  };
  const roleRows = breakdownRows.filter((r: any) => r.kind === "role").map((r: any) => ({ role: r.label, c: Number(r.c) }));
  const courseStatus = pick("course");
  const ticketRows = pick("ticket");
  const orderBreakdown = pick("order");

  const users = Number(c.users ?? 0);
  const newUsers = Number(c.new_users ?? 0);
  const queue = Number(c.queue ?? 0);
  const ticketsOpen = Number(c.tickets_open ?? 0);
  const newUserDays = series("user");
  const attemptDays = series("attempt");
  const enrollDays = series("enroll");

  const agg = {
    activeStudents: Number(c.active_students ?? 0),
    newStudents: Number(c.new_students ?? 0),
    attempts: Number(c.attempts ?? 0),
    avgScore: c.avg_score == null ? null : Number(c.avg_score),
    graded: Number(c.graded ?? 0),
    views: Number(c.views ?? 0),
    revenue: Number(c.revenue ?? 0),
    paidOrders: Number(c.paid_orders ?? 0),
    revenueAll: Number(c.revenue_all ?? 0),
    pendingOrders: Number(c.pending_orders ?? 0),
    enrollDays, attemptDays, orderBreakdown,
  };

  const enroll = new Map<string, number>();
  const attempt = new Map<string, { n: number; avg: number | null }>();
  const revenue = new Map<string, number>();
  const views = new Map<string, number>();
  for (const r of courseMetricRows) {
    if (r.kind === "enroll") enroll.set(r.course_id, Number(r.n));
    else if (r.kind === "attempt") attempt.set(r.course_id, { n: Number(r.n), avg: r.avg == null ? null : Number(r.avg) });
    else if (r.kind === "revenue") revenue.set(r.course_id, Number(r.n));
    else if (r.kind === "views") views.set(r.course_id, Number(r.n));
  }
  const table: TableRow[] = courseRows.map((row: any) => {
    const a = attempt.get(row.id);
    return {
      title: row.title,
      href: `/courses/${row.id}`,
      cells: [num(enroll.get(row.id) ?? 0), num(a?.n ?? 0), score(a?.avg), money(revenue.get(row.id) ?? 0), num(views.get(row.id) ?? 0)],
    };
  });

  const publishedCourses = courseStatus.find((r: any) => r.status === "published")?.c ?? 0;

  return {
    title: "إحصائيات المنصة",
    sub: "صورة كاملة للمستخدمين والكورسات والاشتراكات والدعم",
    period: key,
    periodLabel: p.label,
    rangeLabel: p.rangeLabel,
    note: "كل رقم هنا استعلام مباشر على قاعدة بيانات المنصة.",
    tiles: [
      { label: agree(users, { one: "مستخدم", two: "مستخدمان", few: "مستخدمين", many: "مستخدمًا" }), value: num(users), hint: `${num(newUsers)} جداد في ${keep(p.label)}`, href: "/app/admin/users", icon: "users" },
      { label: "طلاب نشطين", value: num(agg.activeStudents), hint: "عليهم اشتراك ساري", href: "/app/admin/users", icon: "students" },
      { label: agree(publishedCourses, { one: "كورس منشور", two: "كورسان منشوران", few: "كورسات منشورة", many: "كورس منشور" }), value: num(publishedCourses), hint: `من ${countN(courseStatus.reduce((s: number, r: any) => s + r.c, 0), "course")}`, href: "/app/admin/courses", icon: "course" },
      { label: `إيراد مؤكد · ${keep(p.label)}`, value: money(agg.revenue), hint: `${countN(agg.paidOrders, "subscription")}`, icon: "money" },
      { label: "إجمالي الإيراد", value: money(agg.revenueAll), hint: "من أول يوم", icon: "money" },
      { label: `واجبات مستلمة · ${keep(p.label)}`, value: num(agg.attempts), hint: `${num(agg.graded)} مصححة`, icon: "attempts" },
      { label: `متوسط الدرجات · ${keep(p.label)}`, value: score(agg.avgScore), icon: "trend" },
      { label: agree(queue, { one: "طلب في انتظار التحقق", two: "طلبان في انتظار التحقق", few: "طلبات في انتظار التحقق", many: "طلبًا في انتظار التحقق" }), value: num(queue), hint: agree(queue, { one: "طلب مستني قرار", two: "طلبان مستنيان قرار", few: "طلبات مستنية قرار", many: "طلبًا مستنيًا قرار" }), href: "/app/admin/queue", icon: "flag" },
      { label: agree(ticketsOpen, { one: "تذكرة دعم مفتوحة", two: "تذكرتا دعم مفتوحتان", few: "تذاكر دعم مفتوحة", many: "تذكرة دعم مفتوحة" }), value: num(ticketsOpen), hint: "محتاجة رد", href: "/app/admin/tickets", icon: "ticket" },
      { label: `${agree(agg.views, { one: "درس اتشاهد", two: "درسان اتشاهدا", few: "دروس اتشاهدت", many: "درسًا اتشاهد" })} · ${keep(p.label)}`, value: num(agg.views), icon: "play" },
    ],
    series: [
      { title: "مستخدمين جداد", unit: "حساب", bars: toSeries(newUserDays, key), total: newUsers },
      { title: "واجبات مستلمة", unit: "تسليم", bars: toSeries(agg.attemptDays, key), total: agg.attempts },
    ],
    table: {
      title: "الكورسات على المنصة",
      headers: COURSE_HEADERS,
      rows: table,
      empty: "مفيش كورسات على المنصة لسه.",
      action: { href: "/app/admin/courses", label: "إدارة الكورسات" },
    },
    breakdowns: [
      { title: "توزيع الأدوار", items: roleRows.map((r: any) => ({ label: ROLE_AR[String(r.role)] ?? String(r.role), value: r.c })), href: "/app/admin/users" },
      { title: "حالة الكورسات", items: courseStatus.map((r: any) => ({ label: r.status, value: r.c })), href: "/app/admin/courses" },
      { title: "حالة طلبات الاشتراك", items: agg.orderBreakdown.map((r) => ({ label: r.status, value: r.c })) },
      { title: "حالة تذاكر الدعم", items: ticketRows.map((r: any) => ({ label: r.status, value: r.c })), href: "/app/admin/tickets" },
    ],
  };
}
