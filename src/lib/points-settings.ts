import { all, get, nowIso, run } from "@/lib/db";

/**
 * إعدادات لوحة الشرف والنقاط — مفاتيح في app_settings تحت points.*
 * القراءة بس في مسار العرض، والكتابة من أكشن الأدمن.
 */
export type PointsPeriod = "week" | "month" | "term";
export type PointsDisplay = "full" | "masked" | "hidden";

export interface PointsSettings {
  enabled: boolean;
  display: PointsDisplay;
  period: PointsPeriod;
  rate: number;
}

const DEFAULTS: PointsSettings = { enabled: true, display: "masked", period: "month", rate: 1 };

function read(key: string): string | null {
  const row = get<any>(`SELECT value FROM app_settings WHERE key = ?`, `points.${key}`);
  return row?.value ?? null;
}

export function getPointsSettings(): PointsSettings {
  const enabled = read("board_enabled");
  const display = read("display_mode");
  const period = read("period");
  const rate = read("rate");
  return {
    enabled: enabled === null ? DEFAULTS.enabled : enabled === "1",
    display: (["full", "masked", "hidden"] as const).includes(display as any) ? (display as PointsDisplay) : DEFAULTS.display,
    period: (["week", "month", "term"] as const).includes(period as any) ? (period as PointsPeriod) : DEFAULTS.period,
    rate: rate && Number.isFinite(Number(rate)) && Number(rate) > 0 ? Number(rate) : DEFAULTS.rate,
  };
}

export function savePointsSettings(next: PointsSettings) {
  const now = nowIso();
  const pairs: [string, string][] = [
    ["board_enabled", next.enabled ? "1" : "0"],
    ["display_mode", next.display],
    ["period", next.period],
    ["rate", String(next.rate)],
  ];
  for (const [k, v] of pairs) {
    run(
      `INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      `points.${k}`, v
    );
  }
  run(`INSERT INTO app_settings (key, value) VALUES ('points.updated_at', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, now);
}

/** بداية الدورة الحالية — الأساس اللي بيتحسب عليه ترتيب الأوائل */
export function periodStart(period: PointsPeriod, now = new Date()): string {
  const d = new Date(now.getTime());
  if (period === "week") {
    // الأسبوع بيبدأ السبت في مصر
    const day = d.getUTCDay(); // 0=الأحد
    const back = (day + 1) % 7;
    d.setUTCDate(d.getUTCDate() - back);
    d.setUTCHours(0, 0, 0, 0);
    return d.toISOString();
  }
  if (period === "month") {
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
  }
  // الترم: آخر 180 يوم
  const t = new Date(d.getTime() - 180 * 864e5);
  t.setUTCHours(0, 0, 0, 0);
  return t.toISOString();
}

/** الطلاب اللي قافلين ظهور اسمهم — الاسم بيتقنّع في لوحة الأوائل */
export function hiddenNames(): Set<string> {
  return new Set(
    all<any>(`SELECT user_id FROM user_privacy WHERE key = 'show_name' AND value = '0'`).map((r) => r.user_id as string)
  );
}

/** الطلاب اللي قافلين ظهور نقاطهم — بيتشالوا من لوحة الأوائل */
export function hiddenFromBoard(): Set<string> {
  return new Set(
    all<any>(`SELECT user_id FROM user_privacy WHERE key = 'show_points' AND value = '0'`).map((r) => r.user_id as string)
  );
}
