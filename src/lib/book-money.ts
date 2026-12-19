import { get } from "@/lib/db";
/**
 * حساب فلوس الطلب في مكان واحد. أي رقم بيتغيّر في الإعدادات بيتحرك من هنا،
 * ومفيش سعر مكتوب في صفحتين. سعر التوصيل بيتقرا من الطلب، ولو فاضي يبقى
 * «مش متحدد» وبيتعرض كده، مش صفر ومش رقم من عندنا.
 */
export type OrderMoney = {
  bookCents: number | null;
  deliveryCents: number | null;
  totalCents: number | null;
  deliveryKnown: boolean;
  deliveryFree: boolean;
  totalKnown: boolean;
  /** ليه الإجمالي مش معروف: سعر الكتاب ناقص، ولا التوصيل ناقص. */
  totalReason: "ok" | "no_book_price" | "no_delivery";
};

export function orderMoney(o: { price_cents?: number | null; delivery_cents?: number | null; mode?: string | null }): OrderMoney {
  const mode = String(o.mode ?? "centre");
  const bookCents = o.price_cents == null ? null : Number(o.price_cents);
  const deliveryFree = mode === "centre";
  const deliveryCents = deliveryFree ? 0 : (o.delivery_cents == null ? null : Number(o.delivery_cents));
  const deliveryKnown = deliveryCents != null;
  const totalCents = bookCents == null || !deliveryKnown ? null : bookCents + (deliveryCents as number);
  const totalReason = bookCents == null ? "no_book_price" : !deliveryKnown ? "no_delivery" : "ok";
  return { bookCents, deliveryCents, totalCents, deliveryKnown, deliveryFree, totalKnown: totalCents != null, totalReason };
}

/**
 * أسعار التوصيل لكل محافظة بتيجي من الإعدادات (JSON: { "القاهرة": 12000, ... }).
 * طول ما الإعدادات فاضية، مفيش سعر: الصفحات بتقول «مش متحدد» وشركة الشحن بتفضل مقفولة.
 */
export function deliveryPrices(): Record<string, number> {
  try {
    const row = get<any>(`SELECT value FROM app_settings WHERE key = 'book_delivery_prices'`);
    if (!row?.value) return {};
    const parsed = JSON.parse(String(row.value));
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) out[String(k)] = Math.round(n);
    }
    return out;
  } catch { return {}; }
}

/** سعر التوصيل لمحافظة، أو null لو المحافظة مش في الجدول (مفيش رقم من عندنا). */
export function deliveryCentsFor(gov?: string | null): number | null {
  const key = String(gov ?? "").trim();
  if (!key) return null;
  const prices = deliveryPrices();
  return Object.prototype.hasOwnProperty.call(prices, key) ? prices[key] : null;
}

/** شركة الشحن مش بتتفتح غير لما يكون فيه سعر توصيل معتمد. */
export function carrierEnabled(): boolean {
  return Object.keys(deliveryPrices()).length > 0;
}
