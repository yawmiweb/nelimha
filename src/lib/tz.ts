/**
 * مكان واحد بيتحوّل بين الوقت المخزّن (UTC) وتوقيت مصر (Africa/Cairo).
 * كل قراءة وكل حساب لموعد بيعدّي من هنا — بما في ذلك التوقيت الصيفي.
 * ممنوع أي `new Date("...T...")` على وقت مخزّن من غير المنطقة (فيه حارس في البيلد).
 */
export const CAIRO_TZ = "Africa/Cairo";

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAIRO_TZ,
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

export type CairoParts = { y: number; m: number; day: number; hh: number; mm: number; ss: number };

/** أجزاء التاريخ والوقت زي ما الناس في مصر شايفينها. */
export function cairoParts(d: Date): CairoParts {
  const p: Record<string, string> = {};
  for (const part of partsFmt.formatToParts(d)) if (part.type !== "literal") p[part.type] = part.value;
  const hh = Number(p.hour) % 24; // Intl بترجّع 24 لوسط الليل في بعض المتصفحات
  return { y: Number(p.year), m: Number(p.month), day: Number(p.day), hh, mm: Number(p.minute), ss: Number(p.second) };
}

/** مفتاح اليوم «YYYY-MM-DD» بتوقيت مصر. */
export function cairoDayKey(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const p = cairoParts(d);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * تاريخ + وقت بتوقيت مصر → ISO بتوقيت UTC.
 * بيحسب فرق مصر في اللحظة دي (ساعتين أو 3 ساعات حسب التوقيت الصيفي) ويطبّقه.
 */
export function cairoToIso(day: string, hhmm = "00:00"): string {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  const [hh, mm] = (hhmm || "00:00").split(":").map(Number);
  const naive = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  let ts = naive;
  for (let i = 0; i < 2; i++) {
    const p = cairoParts(new Date(ts));
    const asUtc = Date.UTC(p.y, p.m - 1, p.day, p.hh, p.mm, p.ss);
    const offset = asUtc - ts; // مصر متقدّمة على UTC
    ts = naive - offset;
  }
  return new Date(ts).toISOString();
}

/** الوقت المخزّن → «HH:MM» بتوقيت مصر (لحقول الإدخال). */
export function hhmmInCairo(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const p = cairoParts(d);
  return `${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
}

/**
 * يوم كامل (مناسبة، عطلة، تاريخ من غير وقت) → «YYYY-MM-DD» بتقويم مصر.
 * لو القيمة جاية بلحظة (زي 00:00 UTC قديمة) بنحوّلها لتاريخ مصر الأول،
 * فمفيش أي احتمال إن اليوم يزحف يوم كامل ولا تظهر ساعة.
 */
export function allDayKey(value?: string | null): string | null {
  if (!value) return null;
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : cairoDayKey(d);
}

/** يوم الأسبوع بتوقيت مصر (0 = الأحد). */
export function cairoWeekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}
