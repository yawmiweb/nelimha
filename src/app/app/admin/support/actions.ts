"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { audit } from "@/lib/system";
import { deleteFaq, saveSupportText, upsertFaq } from "@/lib/support-content";

const BACK = "/app/admin/support";

export async function saveSupportTextAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const key = String(formData.get("key") ?? "");
  const value = String(formData.get("value") ?? "").trim();
  if (!key) redirect(`${BACK}?error=` + encodeURIComponent("النص مش محدد."));
  if (value.length < 10) redirect(`${BACK}?error=` + encodeURIComponent("اكتب نص واضح (10 حروف على الأقل)."));
  saveSupportText(key, value);
  audit(admin.id, "support.text_update", "support_settings", key, { length: value.length });
  revalidatePath(BACK);
  revalidatePath("/app/support");
  redirect(`${BACK}?saved=1`);
}

export async function saveFaqAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const faqId = String(formData.get("faqId") ?? "") || undefined;
  const question = String(formData.get("question") ?? "").trim();
  const answer = String(formData.get("answer") ?? "").trim();
  const sort = Number(String(formData.get("sort") ?? "0").replace(/[^\d-]/g, "")) || 0;
  const isActive = String(formData.get("is_active") ?? "") === "1" ? 1 : 0;
  if (question.length < 5) redirect(`${BACK}?error=` + encodeURIComponent("اكتب السؤال."));
  if (answer.length < 5) redirect(`${BACK}?error=` + encodeURIComponent("اكتب الرد."));
  const savedId = upsertFaq({ id: faqId, question, answer, sort, is_active: isActive });
  audit(admin.id, faqId ? "support.faq_update" : "support.faq_create", "support_faqs", savedId, { question });
  revalidatePath(BACK);
  revalidatePath("/app/support");
  redirect(`${BACK}?saved=faq`);
}

export async function deleteFaqAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const faqId = String(formData.get("faqId") ?? "");
  if (faqId) {
    deleteFaq(faqId);
    audit(admin.id, "support.faq_delete", "support_faqs", faqId, {});
  }
  revalidatePath(BACK);
  revalidatePath("/app/support");
  redirect(`${BACK}?saved=faq`);
}
