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
};

export function orderMoney(o: { price_cents?: number | null; delivery_cents?: number | null; mode?: string | null }): OrderMoney {
  const mode = String(o.mode ?? "centre");
  const bookCents = o.price_cents == null ? null : Number(o.price_cents);
  const deliveryFree = mode === "centre";
  const deliveryCents = deliveryFree ? 0 : (o.delivery_cents == null ? null : Number(o.delivery_cents));
  const deliveryKnown = deliveryCents != null;
  const totalCents = bookCents == null || !deliveryKnown ? null : bookCents + (deliveryCents as number);
  return { bookCents, deliveryCents, totalCents, deliveryKnown, deliveryFree, totalKnown: totalCents != null };
}
