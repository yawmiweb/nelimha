"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { placeOrder } from "@/lib/books";
import { audit } from "@/lib/system";

const BACK = "/app/student/books";

export async function placeOrderAction(formData: FormData) {
  const user = await requireRoles(["student"], BACK);
  const bookId = String(formData.get("bookId") ?? "");
  const kind = String(formData.get("kind") ?? "request") === "buy" ? "buy" : "request";
  const res = placeOrder(user.id, bookId, kind as "request" | "buy", String(formData.get("note") ?? "") || null);
  if (!res.ok) redirect(`${BACK}?error=` + encodeURIComponent(res.error));
  audit(user.id, "books.order", "books", bookId, { kind });
  revalidatePath(BACK);
  redirect(`${BACK}?sent=` + encodeURIComponent(kind));
}
