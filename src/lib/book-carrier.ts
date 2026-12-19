/**
 * وصلة شركة الشحن: واجهة واحدة، وتنفيذها الوحيد دلوقتي «يدوي»، مفيش أي نداء
 * على Bosta أو ShipBlu هنا. لما العميل يختار شركة، بيتضاف تنفيذ جديد بنفس
 * الواجهة، والشاشات فوقها ما بتتغيّرش.
 */
export type ShipmentResult =
  | { ok: true; provider: string; tracking: string | null; note: string }
  | { ok: false; error: string };

export interface BookCarrier {
  key: string;
  label: string;
  /** الشركة بتقدر تعمل شحنة بنفسها؟ اليدوي لأ: المدرس بيسلّم بنفسه. */
  automated: boolean;
  createShipment(order: { id: string; gov?: string | null; address?: string | null; phone?: string | null }): Promise<ShipmentResult>;
}

/** التنفيذ اليدوي: المدرس بيسلّم الكتاب بنفسه، ومفيش شحنة ولا تتبع. */
export const MANUAL_CARRIER: BookCarrier = {
  key: "manual",
  label: "تسليم يدوي",
  automated: false,
  async createShipment() {
    return { ok: true, provider: "manual", tracking: null, note: "تسليم يدوي: مفيش شركة شحن." };
  },
};

const CARRIERS: Record<string, BookCarrier> = { manual: MANUAL_CARRIER };

/** الشركة النشطة من الإعدادات، والافتراضي يدوي. */
export function activeCarrier(key?: string | null): BookCarrier {
  return CARRIERS[String(key ?? "manual")] ?? MANUAL_CARRIER;
}

/** لما الطلب يبقى جاهز: بنسأل الشركة النشطة، ونرجّع سطر للسجل. */
export async function prepareShipment(order: { id: string; mode?: string | null; gov?: string | null; address?: string | null; phone?: string | null }): Promise<string | null> {
  if (String(order.mode ?? "centre") !== "carrier") return null;
  const res = await activeCarrier().createShipment(order);
  return res.ok ? res.note : res.error;
}
