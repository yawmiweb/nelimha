"use server";
import { redirect } from "next/navigation";
import { setResult } from "@/lib/result-flash";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { createOffer, dealById, offerOf, requestById, saveFreelancerProfile, setDealStatus } from "@/lib/freelance";
import { audit } from "@/lib/system";

const BACK = "/app/freelancer";
const err = (back: string, m: string) => redirect(`${back}?error=` + encodeURIComponent(m));

export async function saveProfileAction(formData: FormData) {
  const user = await requireRoles(["freelancer"], BACK);
  const bio = String(formData.get("bio") ?? "").trim() || null;
  const portfolioUrl = String(formData.get("portfolioUrl") ?? "").trim() || null;
  if (portfolioUrl && !/^https?:\/\//i.test(portfolioUrl)) err(BACK, "لينك الأعمال لازم يبدأ بـhttps://");
  saveFreelancerProfile(user.id, { bio, portfolioUrl });
  audit(user.id, "freelance.profile_save", "freelancer_profiles", user.id, { hasPortfolio: Boolean(portfolioUrl) });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function createOfferAction(formData: FormData) {
  const user = await requireRoles(["freelancer"], BACK);
  const requestId = String(formData.get("requestId") ?? "");
  const req = requestById(requestId);
  if (!req || req.status !== "open") err(BACK, "الطلب ده مش مفتوح للعروض.");
  if (offerOf(requestId, user.id)) err(BACK, "انت بعت عرض على الطلب ده قبل كده.");
  const priceRaw = String(formData.get("price") ?? "").trim();
  const priceCents = Math.round(Number(priceRaw) * 100);
  if (!priceRaw || !Number.isFinite(priceCents) || priceCents <= 0) err(BACK, "اكتب سعرك بالجنيه.");
  const daysRaw = String(formData.get("days") ?? "").trim();
  const days = daysRaw ? Math.max(1, Math.round(Number(daysRaw))) : null;
  const note = String(formData.get("note") ?? "").trim() || null;
  const oid = createOffer(requestId, user.id, { priceCents, days, note });
  audit(user.id, "freelance.offer_create", "freelance_offers", oid, { requestId, priceCents });
  revalidatePath(BACK);
  await setResult("وصل عرضك للمعلن، وهتلاقيه في «عروضي» لحد ما يرد.");
  redirect(`${BACK}`);
}

const DEALS = "/app/freelancer/deals";

export async function dealStatusAction(formData: FormData) {
  const user = await requireRoles(["freelancer"], DEALS);
  const dealId = String(formData.get("dealId") ?? "");
  const status = String(formData.get("status") ?? "");
  const deal = dealById(dealId);
  if (!deal || deal.freelancer_user_id !== user.id) err(DEALS, "الاتفاق مش بتاعك.");
  if (!["in_progress", "delivered", "disputed"].includes(status)) err(DEALS, "خطوة مش معروفة.");
  setDealStatus(dealId, status);
  audit(user.id, "freelance.deal_status", "freelance_deals", dealId, { status });
  revalidatePath(DEALS);
  redirect(`${DEALS}?saved=1`);
}
