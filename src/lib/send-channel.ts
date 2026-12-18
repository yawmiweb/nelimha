/**
 * طبقة إرسال واحدة لكل رسايل واتساب.
 *
 * الوضع الحالي: "manual" — المنصة بتجهّز الرسالة وتفتح واتساب صاحب الحساب بضغطة.
 * لما رقم المنصة ومفاتيح WhatsApp Cloud API يبقوا موجودين في البيئة، نفس الدالة
 * بتبعت من المنصة على طول، من غير أي تغيير في الصفحات.
 */
export type SendMode = "manual" | "api";

/** سطر المتابعة في آخر كل رسالة — بيتبني من بيانات دعم المدرس نفسها. */
export const MESSAGE_FOOTER_BASE = "ده رقم متابعة، وللاستفسار كلّم دعم المستر";

export type SupportContact = { whatsapp?: string | null; telegram?: string | null };

/** السطر بيتغيّر حسب اللي المدرس مسجّله: رقم واتساب، رابط تليجرام، الاتنين، ولا حاجة. */
export function footerLine(c: SupportContact): string {
  const wa = String(c.whatsapp ?? "").trim();
  const tg = String(c.telegram ?? "").trim();
  if (wa && tg) return `${MESSAGE_FOOTER_BASE} على واتساب ${wa} أو تليجرام ${tg}`;
  if (wa) return `${MESSAGE_FOOTER_BASE} على واتساب ${wa}`;
  if (tg) return `${MESSAGE_FOOTER_BASE} على تليجرام ${tg}`;
  return `${MESSAGE_FOOTER_BASE} — كلّم دعم المنصة`;
}

export function withFooter(body: string, c: SupportContact = {}): string {
  const line = footerLine(c);
  const text = String(body ?? "").trim();
  if (text.includes(MESSAGE_FOOTER_BASE)) return text;
  return text ? `${text}\n\n${line}` : line;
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
