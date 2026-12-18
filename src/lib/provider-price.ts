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
export function parsePrice(text: string): number | null {
  const clean = text.replace(/&nbsp;|&amp;/g, " ");
  const m = clean.match(/(?:EGP|ج\.م|جنيه|USD|\$)\s*([\d.,]+)|([\d.,]+)\s*(?:EGP|ج\.م|جنيه|USD|\$)/i);
  if (!m) return null;
  const raw = latinDigits(m[1] ?? m[2] ?? "");
  const num = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100);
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
      price = parsePrice(html);
      excerpt = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 240);
      if (price === null) { status = "parse_failed"; error = "مقدرتش ألاقي سعر في الصفحة"; }
    } catch (e: any) {
      status = "failed";
      error = e?.message ?? "الفحص فشل";
    }
  }
  const fallback = Number(opts.fallbackCents ?? settingNumber(`provider_fallback_${key}`, 0));
  const effective = price ?? (fallback > 0 ? fallback : null);
  const current = Number(settingNumber(`provider_base_${key}`, 0));
  const diff = effective !== null && current > 0 ? effective - current : 0;
  run(`INSERT INTO provider_price_checks (id, provider_key, url, read_at, price_cents, status, error, excerpt, diff_cents, period_key)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    id("ppc"), key, url || null, readAt, effective, status, error, excerpt, diff, readAt.slice(0, 10));
  // لو الفحص فشل: بنسجل إن القيمة بديلة، ومابنغيّرش سعر الأساس.
  if (price === null && fallback > 0) {
    run(`INSERT INTO app_settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, `provider_fallback_${key}`, String(fallback));
  }
  return { ok: status === "ok", status, price: effective, usedFallback: price === null && fallback > 0, diff, url, error, readAt };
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
      `SELECT id, name_ar, feature_key, base_price_cents, base_updated_at, cost_cents, base_fallback_cents FROM plans ORDER BY plan_kind, name_ar`
    );
  } catch { return []; }
}
