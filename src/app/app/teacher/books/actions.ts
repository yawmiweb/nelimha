"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCourseRow, requireTeacherArea } from "@/lib/access";
import { createBook, setBookActive, setOrderStatus } from "@/lib/books";
import { audit } from "@/lib/system";

const BACK = "/app/teacher/books";

export async function createBookAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) redirect(`${BACK}?error=` + encodeURIComponent("اكتب اسم الكتاب (3 حروف على الأقل)."));
  const courseId = String(formData.get("courseId") ?? "") || null;
  if (courseId) {
    const course = getCourseRow(courseId);
    if (!course || course.teacher_user_id !== user.id) redirect(`${BACK}?error=` + encodeURIComponent("اختار كورس من كورساتك."));
  }
  const priceRaw = String(formData.get("price") ?? "").trim();
  const priceCents = priceRaw ? Math.round(Number(priceRaw) * 100) : null;
  if (priceRaw && (!Number.isFinite(priceCents) || (priceCents as number) < 0)) redirect(`${BACK}?error=` + encodeURIComponent("السعر مش رقم صحيح."));
  const stockRaw = String(formData.get("stock") ?? "").trim();
  const bookId = createBook(user.id, {
    title, courseId,
    author: String(formData.get("author") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    priceCents: priceCents as number | null,
    stock: stockRaw ? Math.max(0, Math.round(Number(stockRaw))) : null,
  });
  audit(user.actorId, "books.create", "books", bookId, { title });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function toggleBookAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const bookId = String(formData.get("bookId") ?? "");
  const active = String(formData.get("active") ?? "") === "1";
  setBookActive(user.id, bookId, active);
  audit(user.actorId, "books.toggle", "books", bookId, { active });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function setOrderStatusAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const orderId = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "");
  const changed = setOrderStatus(user.id, orderId, status);
  if (changed) audit(user.actorId, "books.status", "book_orders", orderId, { status });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}
