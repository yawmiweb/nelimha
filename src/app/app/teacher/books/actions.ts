"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCourseRow, requireTeacherArea } from "@/lib/access";
import { createBook, setBookActive, setBookStock, setOrderStatus } from "@/lib/books";
import { audit } from "@/lib/system";
import { trySaveUpload } from "@/lib/media";

const BACK = "/app/teacher/books";
const NEW = "/app/teacher/books/new";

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
    title, courseId, subjectId: String(formData.get("subjectId") ?? "") || null,
    author: String(formData.get("author") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    priceCents: priceCents as number | null,
    stock: stockRaw ? Math.max(0, Math.round(Number(stockRaw))) : null,
  });
  audit(user.actorId, "books.create", "books", bookId, { title });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

/** إضافة كتاب من صفحة الإضافة: نفس التحقق، وغلاف اختياري، ورسالة الخطأ بترجّع لنفس الصفحة. */
export async function createBookPageAction(formData: FormData) {
  const user = await requireTeacherArea(NEW, ["teacher", "teacher_team"]);
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) redirect(`${NEW}?error=` + encodeURIComponent("اكتب اسم الكتاب (3 حروف على الأقل)."));
  const courseId = String(formData.get("courseId") ?? "") || null;
  if (courseId) {
    const course = getCourseRow(courseId);
    if (!course || course.teacher_user_id !== user.id) redirect(`${NEW}?error=` + encodeURIComponent("اختار كورس من كورساتك."));
  }
  const priceRaw = String(formData.get("price") ?? "").trim();
  const priceCents = priceRaw ? Math.round(Number(priceRaw) * 100) : null;
  if (priceRaw && (!Number.isFinite(priceCents) || (priceCents as number) < 0)) redirect(`${NEW}?error=` + encodeURIComponent("السعر مش رقم صحيح."));
  const stockRaw = String(formData.get("stock") ?? "").trim();
  const coverFile = formData.get("cover");
  const { asset, error } = await trySaveUpload(coverFile instanceof File ? coverFile : null, {
    ownerId: user.id, policy: "public", kindHint: "image", courseId: courseId ?? undefined,
  });
  if (error) redirect(`${NEW}?error=` + encodeURIComponent(error));
  const bookId = createBook(user.id, {
    title, courseId, subjectId: String(formData.get("subjectId") ?? "") || null,
    author: String(formData.get("author") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    priceCents: priceCents as number | null,
    stock: stockRaw ? Math.max(0, Math.round(Number(stockRaw))) : null,
    coverAssetId: asset?.id ?? null,
  });
  audit(user.actorId, "books.create", "books", bookId, { title, hasImage: !!asset });
  revalidatePath(BACK);
  revalidatePath(NEW);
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
  const res = setOrderStatus(user.id, orderId, status);
  if (!res.ok) redirect(`${BACK}?error=` + encodeURIComponent(res.error));
  audit(user.actorId, "books.status", "book_orders", orderId, { status });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

/** تعديل عدد النسخ: تصحيح رقم غلط من غير ما يعيد إضافة الكتاب. */
export async function setStockAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const bookId = String(formData.get("bookId") ?? "");
  const raw = String(formData.get("stock") ?? "").trim();
  const stock = raw === "" ? null : Math.max(0, Math.round(Number(raw)));
  if (raw !== "" && !Number.isFinite(Number(raw))) redirect(`${BACK}?error=` + encodeURIComponent("عدد النسخ مش رقم صحيح."));
  const changed = setBookStock(user.id, bookId, stock);
  if (changed) audit(user.actorId, "books.stock", "books", bookId, { stock });
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}
