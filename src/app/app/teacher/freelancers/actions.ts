"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { acceptOffer, createRequest, dealById, setDealStatus } from "@/lib/freelance";
import { audit } from "@/lib/system";

const BACK = "/app/teacher/freelancers";
const err = (m: string) => redirect(`${BACK}?error=` + encodeURIComponent(m));

export async function createRequestAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 4) err("اكتب عنوان للطلب (4 حروف على الأقل).");
  const body = String(formData.get("body") ?? "").trim() || null;
  const specialtyId = String(formData.get("specialtyId") ?? "") || null;
  const budgetRaw = String(formData.get("budget") ?? "").trim();
  const budgetCents = budgetRaw ? Math.round(Number(budgetRaw) * 100) : null;
  if (budgetRaw && (!Number.isFinite(budgetCents) || (budgetCents as number) < 0)) err("الميزانية مش رقم صحيح.");
  const deadline = String(formData.get("deadline") ?? "").trim() || null;
  const rid = createRequest(user.id, { title, body, specialtyId, budgetCents, deadline });
  audit(user.actorId, "freelance.request_create", "freelance_requests", rid, { title });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function acceptOfferAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const offerId = String(formData.get("offerId") ?? "");
  const dealId = acceptOffer(user.id, offerId);
  if (!dealId) err("مش عارفين نقبل العرض ده. حدّث الصفحة وجرب تاني.");
  audit(user.actorId, "freelance.offer_accept", "freelance_deals", dealId as string, { offerId });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function dealStatusAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const dealId = String(formData.get("dealId") ?? "");
  const status = String(formData.get("status") ?? "");
  const deal = dealById(dealId);
  if (!deal || deal.teacher_user_id !== user.id) err("الاتفاق مش بتاعك.");
  const allowed = ["funded", "approved", "released", "disputed"];
  if (!allowed.includes(status)) err("خطوة مش معروفة.");
  setDealStatus(dealId, status);
  audit(user.actorId, "freelance.deal_status", "freelance_deals", dealId, { status });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}
