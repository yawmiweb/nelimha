"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { addOrderEvent, handOverWithCode, orderDetail, rejectOrder, setOrderStatus } from "@/lib/books";
import { prepareShipment } from "@/lib/book-carrier";
import { audit } from "@/lib/system";

function back(id: string, msg: string) {
  return `/app/teacher/books/orders/${id}?${msg}`;
}

export async function moveOrderAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireTeacherArea(`/app/teacher/books/orders/${orderId}`, ["teacher", "teacher_team"]);
  const status = String(formData.get("status") ?? "");
  const res = setOrderStatus(user.id, orderId, status);
  if (!res.ok) redirect(back(orderId, "error=" + encodeURIComponent(res.error)));
  if (status === "ready") {
    const o = orderDetail(orderId);
    const note = await prepareShipment({ id: orderId, mode: o?.mode, gov: o?.gov, address: o?.address, phone: o?.phone });
    if (note) addOrderEvent(orderId, "ready", user.actorId ?? user.id, note);
  }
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

export async function rejectOrderAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireTeacherArea(`/app/teacher/books/orders/${orderId}`, ["teacher", "teacher_team"]);
  const reason = String(formData.get("reason") ?? "other");
  const note = String(formData.get("note") ?? "").trim() || null;
  const res = rejectOrder(user.id, orderId, reason, note);
  if (!res.ok) redirect(back(orderId, "error=" + encodeURIComponent(res.error)));
  audit(user.actorId, "books.reject", "book_orders", orderId, { reason });
  revalidatePath(`/app/teacher/books/orders/${orderId}`);
  redirect(back(orderId, "saved=1"));
}
