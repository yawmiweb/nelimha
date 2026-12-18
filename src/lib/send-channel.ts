/**
 * طبقة إرسال واحدة لكل رسايل واتساب.
 *
 * الوضع الحالي: "manual" — المنصة بتجهّز الرسالة وتفتح واتساب صاحب الحساب بضغطة.
 * لما رقم المنصة ومفاتيح WhatsApp Cloud API يبقوا موجودين في البيئة، نفس الدالة
 * بتبعت من المنصة على طول، من غير أي تغيير في الصفحات.
 */
export type SendMode = "manual" | "api";

/** سطر ثابت في آخر كل رسالة — مش بيتشال ومش بيتعدل من المدرس. */
export const MESSAGE_FOOTER = "ده رقم متابعة، وللاستفسار كلّم دعم المستر";

export function withFooter(body: string): string {
  const text = String(body ?? "").trim();
  if (text.endsWith(MESSAGE_FOOTER)) return text;
  return text ? `${text}\n\n${MESSAGE_FOOTER}` : MESSAGE_FOOTER;
}

export function sendMode(): SendMode {
  return process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_ID ? "api" : "manual";
}

/** رابط واتساب جاهز للرسالة — بيستخدم في الوضع اليدوي. */
export function outgoingUrl(phone: string, body: string): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(body)}`;
}

/** إرسال فعلي — في الوضع اليدوي بيرجّع رابط، وفي وضع الـAPI بيبعت من رقم المنصة. */
export async function deliverMessage(to: string, body: string): Promise<{ ok: boolean; mode: SendMode; url?: string; error?: string }> {
  if (sendMode() === "manual") return { ok: true, mode: "manual", url: outgoingUrl(to, body) };
  const token = process.env.WHATSAPP_CLOUD_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: String(to).replace(/\D/g, ""), type: "text", text: { body } }),
    });
    if (!res.ok) return { ok: false, mode: "api", error: `فشل الإرسال من رقم المنصة (${res.status})` };
    return { ok: true, mode: "api" };
  } catch {
    return { ok: false, mode: "api", error: "مش قادر أوصل لمزوّد واتساب." };
  }
}
