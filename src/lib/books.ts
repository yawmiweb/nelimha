import { all, get, id, nowIso, run } from "./db";

/**
 * الكتب: المدرس بيعرض كتاب أو ملزمة (بكورس أو من غير كورس)، والطالب بيطلبه
 * أو بيشتريه. السعر مش بيتخترع من المنصة: لو المدرس حطّه بيظهر، ولو حطهوش
 * مكتوب «السعر بيتحدد مع المدرس»، مفيش رقم من عندنا.
 */
export interface Book {
  id: string; owner_user_id: string; course_id: string | null; title: string;
  author: string | null; description: string | null; cover_asset_id: string | null;
  price_cents: number | null; currency: string; stock: number | null; is_active: number; created_at: string;
  course_title?: string | null;
  teacher_name?: string | null;
  subject?: string | null;
}

/** نص الحالة (وصف): بيظهر كشيب على الطلب. */
export const BOOK_ORDER_STATUS: Record<string, string> = {
  requested: "طلب جديد",
  confirmed: "تم التأكيد",
  delivered: "تم التسليم",
  canceled: "تم الإلغاء",
};

/** نص الزرار (أمر): «تأكيد الطلب» مش «اتأكد». الحالة تفضل وصف والحالة الزرار أمر. */
export const BOOK_ORDER_ACTION: Record<string, string> = {
  confirmed: "تأكيد الطلب",
  delivered: "تسليم الطلب",
  canceled: "إلغاء الطلب",
};

export function booksOf(ownerUserId: string): Book[] {
  try {
    return all<Book>(
      `SELECT b.*, c.title AS course_title FROM books b LEFT JOIN courses c ON c.id = b.course_id
        WHERE b.owner_user_id = ? ORDER BY b.created_at DESC LIMIT 200`, ownerUserId
    );
  } catch { return []; }
}

/** الكتب المتاحة للطالب: كتب مدرسين الكورسات اللي هو مشترك فيها. */
export function booksForStudent(studentUserId: string): Book[] {
  try {
    return all<Book>(
      `SELECT b.*, c.title AS course_title FROM books b
         JOIN courses c ON c.id = b.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE b.is_active = 1
        ORDER BY b.created_at DESC LIMIT 200`, studentUserId
    );
  } catch { return []; }
}

/** متجر الطالب: الكتاب مع اسم المدرس والمادة، عشان الكارت يقول كل حاجة من غير ما تفتح. */
export function storeBooksForStudent(studentUserId: string): Book[] {
  try {
    return all<Book>(
      `SELECT b.*, c.title AS course_title, u.full_name AS teacher_name, s.name_ar AS subject,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = b.course_id
                 AND e.student_user_id = ? AND e.status = 'active') AS enrolled
         FROM books b
         LEFT JOIN courses c ON c.id = b.course_id
         LEFT JOIN users u ON u.id = b.owner_user_id
         LEFT JOIN subjects s ON s.id = c.subject_id
        WHERE b.is_active = 1
        GROUP BY b.id
        ORDER BY b.created_at DESC LIMIT 200`, studentUserId
    );
  } catch { return []; }
}

export function bookById(bookId: string) {
  return get<Book>(`SELECT * FROM books WHERE id = ?`, bookId);
}

export function orderOf(bookId: string, studentUserId: string, kind: string) {
  return get<any>(`SELECT * FROM book_orders WHERE book_id = ? AND student_user_id = ? AND kind = ?`, bookId, studentUserId, kind);
}

export function ordersFor(ownerUserId: string) {
  return all<any>(
    `SELECT o.*, b.title, u.full_name FROM book_orders o
       JOIN books b ON b.id = o.book_id JOIN users u ON u.id = o.student_user_id
      WHERE b.owner_user_id = ? ORDER BY o.created_at DESC LIMIT 200`, ownerUserId
  );
}

export function createBook(ownerUserId: string, input: {
  title: string; courseId?: string | null; author?: string | null; description?: string | null;
  priceCents?: number | null; stock?: number | null; coverAssetId?: string | null;
}) {
  const now = nowIso();
  const bookId = id("bok");
  run(`INSERT INTO books (id, owner_user_id, course_id, title, author, description, cover_asset_id, price_cents, currency, stock, is_active, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,1,?)`,
    bookId, ownerUserId, input.courseId ?? null, input.title.trim(), input.author ?? null,
    input.description ?? null, input.coverAssetId ?? null, input.priceCents ?? null, "EGP", input.stock ?? null, now);
  return bookId;
}

export function setBookActive(ownerUserId: string, bookId: string, active: boolean) {
  return run(`UPDATE books SET is_active = ? WHERE id = ? AND owner_user_id = ?`, active ? 1 : 0, bookId, ownerUserId).changes;
}

export type OrderResult = { ok: true; status: string } | { ok: false; error: string };

/** طلب/شراء كتاب: سطر واحد لكل طالب لكل كتاب، والحالة بتتغيّر من عند المدرس. */
export function placeOrder(studentUserId: string, bookId: string, kind: "request" | "buy", note?: string | null): OrderResult {
  const book = bookById(bookId);
  if (!book || !book.is_active) return { ok: false, error: "الكتاب مش متاح دلوقتي." };
  if (!book.course_id) return { ok: false, error: "الكتاب مش مربوط بكورس. كلّم المدرس." };
  const enrolled = get<any>(`SELECT 1 AS x FROM enrollments WHERE course_id = ? AND student_user_id = ? AND status = 'active'`, book.course_id, studentUserId);
  if (!enrolled) return { ok: false, error: "الكتاب ده لمشتركي الكورس بس." };
  if (kind === "buy" && !book.price_cents) return { ok: false, error: "السعر لسه مش محدد. اطلب الكتاب والمدرس هيكلّمك." };
  if (kind === "buy" && book.stock != null && Number(book.stock) <= 0) return { ok: false, error: "النسخ خلصت. اطلبه والمدرس هيبلّغك لما يوصل." };
  const existing = orderOf(bookId, studentUserId, kind);
  if (existing) return { ok: false, error: "عندك طلب على الكتاب ده بالفعل." };
  const now = nowIso();
  run(`INSERT INTO book_orders (id, book_id, student_user_id, kind, status, note, price_cents, currency, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    id("bko"), bookId, studentUserId, kind, "requested", note ?? null, book.price_cents ?? null, book.currency, now, now);
  return { ok: true, status: "requested" };
}

export function setOrderStatus(ownerUserId: string, orderId: string, status: string) {
  const allowed = Object.keys(BOOK_ORDER_STATUS);
  if (!allowed.includes(status)) return 0;
  const row = get<any>(`SELECT o.id FROM book_orders o JOIN books b ON b.id = o.book_id WHERE o.id = ? AND b.owner_user_id = ?`, orderId, ownerUserId);
  if (!row) return 0;
  return run(`UPDATE book_orders SET status = ?, updated_at = ? WHERE id = ?`, status, nowIso(), orderId).changes;
}

/** طلبات الطالب على الكتب: الكتاب ومدرسه والسعر والحالة والتاريخ، الأحدث الأول. */
export function ordersForStudent(studentUserId: string) {
  try {
    return all<any>(
      `SELECT o.*, b.title, b.price_cents AS book_price_cents, b.cover_asset_id, u.full_name AS teacher_name
         FROM book_orders o
         JOIN books b ON b.id = o.book_id
         LEFT JOIN users u ON u.id = b.owner_user_id
        WHERE o.student_user_id = ? ORDER BY o.created_at DESC LIMIT 200`, studentUserId
    );
  } catch { return []; }
}
