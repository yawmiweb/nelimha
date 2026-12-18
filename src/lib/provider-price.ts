/**
 * تسعير الأساس: سعر المزود الرسمي هو أساس التكلفة.
 *
 * قواعد متّفق عليها:
 * 1) كل خطة/ميزة لها سعر أساس (base_price_cents) وتاريخ آخر تحديث (base_updated_at).
 * 2) في فحص يومي بنقرأ صفحة سعر المزود، ونسجل نتيجة القراءة والفرق — **من غير أي تغيير تلقائي للسعر**.
 * 3) لو القراءة فشلت، بنستخدم القيمة البديلة المحفوظة (base_fallback_cents) وبنسجل إنها بديلة.
 * 4) التطبيق بيحصل بزرار «طبّق السعر» من الأدمن بس، ومكتوب في الصفحة إن مفيش تغيير تلقائي.
 */
import { all, get, id, nowIso, run } from "./db";
import { providerLinks, settingNumber, settingText } from "./storage";
import { latinDigits } from "./format";

export type ProviderKey = "whatsapp" | "sms" | "hosting";

export const PROVIDER_LABELS: Record<ProviderKey, string> = {
  whatsapp: "واتساب", sms: "SMS", hosting: "الاستضافة",
};

function providerUrl(key: ProviderKey) {
  return providerLinks().find((l) => l.key === `provider_url_${key}`)?.url ?? "";
}

/** استخراج أول مبلغ من صفحة السعر. بسيط ومقصود: أي رقم بج.م أو بعلامة عملة. */
export function parsePrice(text: string, opts: { requireCountry?: RegExp } = {}): { cents: number; value: string; currency: string; unit: string } | null {
  const clean = latinDigits(text).replace(/&nbsp;|&amp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  // 1) مبلغ بعملة قبل الرقم أو بعده
  const currency = clean.match(/(?:EGP|USD|EUR)\s*([\d.,]+)|([\d.,]+)\s*(?:EGP|USD|EUR)/i);
  // لو المسار محتاج دولة معيّنة (زي مصر لرسايل SMS): السعر لازم يكون جنب اسم الدولة،
  // وإلا مانحفظش سعر خالص بدل ما ناخد أول رقم في الصفحة.
  const nearCountry = (idx: number) => {
    if (!opts.requireCountry) return true;
    const around = clean.slice(Math.max(0, idx - 400), idx + 400);
    return opts.requireCountry.test(around);
  };
  if (currency) {
    const at = currency.index ?? 0;
    if (!nearCountry(at)) return null;
    const raw = (currency[1] ?? currency[2] ?? "").replace(/,/g, "");
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) {
      const cur = /USD/i.test(currency[0]) ? "USD" : /EUR/i.test(currency[0]) ? "EUR" : "EGP";
      const unit = /per\s*message|\/\s*message|per\s*msg/i.test(clean) ? "لكل رسالة" : /per\s*user|\/\s*user/i.test(clean) ? "لكل مستخدم" : "وحدة";
      return { cents: Math.round(num * 100), value: raw, currency: cur, unit };
    }
  }
  // 2) سعر بوحدة من غير رمز عملة صريح: «0.001 per message»
  const perUnit = clean.match(/([\d][\d.,]*)\s*(?:per\s*message|per\s*msg|\/\s*message|per\s*user)/i);
  if (perUnit) {
    const at = perUnit.index ?? 0;
    if (!nearCountry(at)) return null;
    const num = Number(perUnit[1].replace(/,/g, ""));
    if (Number.isFinite(num) && num > 0) return { cents: Math.round(num * 100), value: perUnit[1], currency: "USD", unit: "لكل رسالة" };
  }
  return null;
}

export function lastCheck(key: ProviderKey) {
  try {
    return get<any>(`SELECT * FROM provider_price_checks WHERE provider_key = ? ORDER BY read_at DESC LIMIT 1`, key) ?? null;
  } catch { return null; }
}

/** فحص مزود واحد: بيقرأ الصفحة، بيسجل النتيجة، وبيرجّع الفرق — ومابيغيّرش أي سعر. */
export async function checkProvider(key: ProviderKey, opts: { triggeredBy?: string | null; fallbackCents?: number } = {}) {
  const url = providerUrl(key);
  const readAt = nowIso();
  let price: number | null = null;
  let status = "ok";
  let error: string | null = null;
  let excerpt: string | null = null;
  let parsedCurrency: string | null = null;
  let parsedUnit: string | null = null;
  let parsedValue: string | null = null;
  if (!url) {
    status = "no_url";
    error = "مفيش لينك صفحة سعر محفوظ للمزود ده";
  } else {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(url, { signal: ctrl.signal, headers: { "user-agent": "NelimhaPriceCheck/1.0" } });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`الصفحة ردّت بحالة ${res.status}`);
      const html = await res.text();
      const parsed = parsePrice(html, key === "sms" ? { requireCountry: /egypt|مصر/i } : {});
      price = parsed?.cents ?? null;
      parsedCurrency = parsed?.currency ?? null;
      parsedUnit = parsed?.unit ?? null;
      parsedValue = parsed?.value ?? null;
      excerpt = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 240);
      if (price === null) {
        status = key === "sms" ? "country_unknown" : "parse_failed";
        error = key === "sms"
          ? "مش عارف السعر بتاع أي مسار — مفيش سعر لمصر في الصفحة، حط السعر البديل."
          : "مقدرتش ألاقي سعر في الصفحة";
      }
    } catch (e: any) {
      status = "failed";
      error = e?.message ?? "الفحص فشل";
    }
  }
  const fallback = Number(opts.fallbackCents ?? settingNumber(`provider_fallback_${key}`, 0));
  const effective = price ?? (fallback > 0 ? fallback : null);
  const current = Number(settingNumber(`provider_base_${key}`, 0));
  const baseCurrency = settingText(`provider_currency_${key}`, "EGP");
  // المقارنة بتتم بس لو نفس العملة — مفيش مقارنة بين دولار وجنيه.
  const comparable = parsedCurrency ? parsedCurrency === baseCurrency : true;
  const diff = comparable && effective !== null && current > 0 ? effective - current : 0;
  if (!comparable) { status = "currency_mismatch"; error = `الصفحة بعملة ${parsedCurrency} وأساسك محفوظ بعملة ${baseCurrency} — المقارنة محتاجة تحويل، وسعر الأساس مابتغيّرش.`; }
  run(`INSERT INTO provider_price_checks (id, provider_key, url, read_at, price_cents, status, error, excerpt, diff_cents, period_key, price_value, currency, unit_text)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id("ppc"), key, url || null, readAt, effective, status, error, excerpt, diff, readAt.slice(0, 10), parsedValue, parsedCurrency, parsedUnit);
  // لو الفحص فشل: بنسجل إن القيمة بديلة، ومابنغيّرش سعر الأساس.
  if (price === null && fallback > 0) {
    run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, `provider_fallback_${key}`, String(fallback));
  }
  // أي فرق مقروء بيتبعت للأدمن كتنبيه — ومابيغيّرش السعر.
  if (diff !== 0) {
    try {
      const { notify } = require("./system") as typeof import("./system");
      const curLabel = (parsedCurrency ?? baseCurrency) === "USD" ? "دولار" : (parsedCurrency ?? baseCurrency) === "EUR" ? "يورو" : "ج.م";
      const diffText = `${Math.abs(diff) / 100} ${curLabel}`;
      const admins = all<any>(`SELECT user_id FROM user_roles WHERE role = 'admin'`).map((r: any) => r.user_id);
      const label = PROVIDER_LABELS[key];
      for (const adminId of admins) {
        notify(adminId, "system", `سعر ${label} اتغير عند المزود`,
          `الفرق ${diffText} — راجع صفحة أسعار ${label}. السعر مابيتغيّرش تلقائي.`,
          "/app/admin/subscriptions");
      }
    } catch { /* التنبيه مش حرج */ }
  }
  return { ok: status === "ok", status, price: effective, value: parsedValue, currency: parsedCurrency, unit: parsedUnit, usedFallback: price === null && fallback > 0, diff, url, error, readAt };
}

/** الفحص اليومي لكل المزودين — مرة واحدة في اليوم لكل مزود. */
export async function dailyProviderCheck() {
  const today = nowIso().slice(0, 10);
  const out: any[] = [];
  for (const key of Object.keys(PROVIDER_LABELS) as ProviderKey[]) {
    const last = lastCheck(key);
    if (last && String(last.read_at).slice(0, 10) === today) { out.push({ key, skipped: true }); continue; }
    out.push({ key, ...(await checkProvider(key)) });
  }
  return out;
}

/** تطبيق سعر الأساس على خطة — بقرار الأدمن بس. */
export function applyBasePrice(planId: string, cents: number, adminId: string) {
  const plan = get<any>(`SELECT * FROM plans WHERE id = ?`, planId);
  if (!plan) return { ok: false as const, error: "الخطة مش موجودة" };
  if (!Number.isFinite(cents) || cents <= 0) return { ok: false as const, error: "السعر لازم يكون أكبر من صفر" };
  const now = nowIso();
  run(`UPDATE plans SET base_price_cents = ?, base_updated_at = ?, cost_cents = ?, updated_at = ? WHERE id = ?`, cents, now, cents, now, planId);
  return { ok: true as const };
}

/** مقارنة سعر المزود الحالي بسعر الأساس المحفوظ لكل خطة. */
export function basePriceRows() {
  try {
    return all<any>(
      `SELECT id, name_ar, feature_key, base_price_cents, base_updated_at, cost_cents, base_fallback_cents
         FROM plans WHERE plan_kind <> 'teacher' ORDER BY plan_kind, name_ar`
    );
  } catch { return []; }
}

/** سعر بديل يدوي للأدمن — بيتسجل مين دخّله وامتى، وبيتستخدم أساس لحد ما القراءة الآلية تشتغل. */
export function setProviderFallback(key: ProviderKey, cents: number, adminId: string) {
  const now = nowIso();
  run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, `provider_fallback_${key}`, String(Math.max(0, Math.round(cents))));
  run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, `provider_fallback_at_${key}`, now);
  run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, `provider_fallback_by_${key}`, adminId);
  return { ok: true as const, at: now };
}

export function providerFallback(key: ProviderKey) {
  return {
    cents: settingNumber(`provider_fallback_${key}`, 0),
    at: settingText(`provider_fallback_at_${key}`, ""),
    by: settingText(`provider_fallback_by_${key}`, ""),
  };
}

/** نص عربي للسعر المقروء — بعملته ووحدته زي ما الصفحة بتقولهم. */
export function priceText(row: { price_value?: string | null; currency?: string | null; unit_text?: string | null; price_cents?: number | null }) {
  const cur = row.currency === "USD" ? "دولار" : row.currency === "EUR" ? "يورو" : row.currency === "EGP" ? "ج.م" : "";
  const val = row.price_value ?? (row.price_cents ? String(Number(row.price_cents) / 100) : null);
  if (!val) return null;
  return `${val} ${cur}${row.unit_text ? ` · ${row.unit_text}` : ""}`.trim();
}
