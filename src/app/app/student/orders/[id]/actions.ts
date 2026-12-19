"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { cancelOrderByStudent, setOrderMode } from "@/lib/books";
import { audit } from "@/lib/system";
import { carrierEnabled } from "@/lib/book-money";

function back(id: string, msg: string) {
  return `/app/student/orders/${id}?${msg}`;
}

export async function saveModeAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireRoles(["student"], `/app/student/orders/${orderId}`);
  const mode = String(formData.get("mode") ?? "centre");
  const gov = String(formData.get("gov") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  if (mode !== "centre" && (!address || address.length < 8)) redirect(back(orderId, "error=" + encodeURIComponent("اكتب العنوان بالتفصيل عشان المدرس يوصّل.")));
  if (mode !== "centre" && !gov) redirect(back(orderId, "error=" + encodeURIComponent("اختار المحافظة.")));
  if (mode === "carrier" && !carrierEnabled()) redirect(back(orderId, "error=" + encodeURIComponent("شركة الشحن هتتفتح لما سعر التوصيل يتحدد.")));
  const changed = setOrderMode(orderId, user.id, { mode, gov, address, phone });
  if (!changed) redirect(back(orderId, "error=" + encodeURIComponent("مش متاح تغيير طريقة الاستلام بعد ما الطلب يبقى جاهز.")));
  audit((user as any).actorId ?? user.id, "books.mode", "book_orders", orderId, { mode });
  revalidatePath(`/app/student/orders/${orderId}`);
  redirect(back(orderId, "saved=1"));
}

export async function cancelOrderAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireRoles(["student"], `/app/student/orders/${orderId}`);
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const changed = cancelOrderByStudent(orderId, user.id, reason);
  if (!changed) redirect(back(orderId, "error=" + encodeURIComponent("مش متاح إلغاء الطلب في الحالة دي.")));
  audit((user as any).actorId ?? user.id, "books.cancel", "book_orders", orderId, { reason });
  revalidatePath("/app/student/orders");
  redirect(back(orderId, "canceled=1"));
}
