"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { handOverWithCode, setOrderStatus } from "@/lib/books";
import { audit } from "@/lib/system";

function back(id: string, msg: string) {
  return `/app/teacher/books/orders/${id}?${msg}`;
}

export async function moveOrderAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireTeacherArea(`/app/teacher/books/orders/${orderId}`, ["teacher", "teacher_team"]);
  const status = String(formData.get("status") ?? "");
  const changed = setOrderStatus(user.id, orderId, status);
  if (!changed) redirect(back(orderId, "error=" + encodeURIComponent("مش متاح النقل للحالة دي.")));
  audit((user as any).actorId ?? user.id, "books.status", "book_orders", orderId, { status });
  revalidatePath(`/app/teacher/books/orders/${orderId}`);
  redirect(back(orderId, "saved=1"));
}

export async function handOverAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireTeacherArea(`/app/teacher/books/orders/${orderId}`, ["teacher", "teacher_team"]);
  const code = String(formData.get("code") ?? "");
  const res = handOverWithCode(user.id, orderId, code);
  if (!res.ok) redirect(back(orderId, "error=" + encodeURIComponent(res.error)));
  audit((user as any).actorId ?? user.id, "books.handover", "book_orders", orderId, {});
  revalidatePath(`/app/teacher/books/orders/${orderId}`);
  redirect(back(orderId, "saved=1"));
}
