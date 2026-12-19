import { all, get, id, nowIso, run } from "./db";
import { carrierEnabled, deliveryCentsFor } from "@/lib/book-money";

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
  preparing: "بيتجهّز",
  ready: "جاهز للتسليم",
  delivered: "تم التسليم",
  canceled: "تم الإلغاء",
};

/** طريقة استلام الطلب: السنتر (مجاني ومدفوع قبل التسليم)، توصيل من المدرس، أو شركة شحن. */
export const BOOK_ORDER_MODE: Record<string, string> = {
  centre: "استلام من السنتر",
  local: "توصيل من المدرس",
  carrier: "شركة شحن",
};

export const BOOK_ORDER_MODE_HINT: Record<string, string> = {
  centre: "الكتاب بيروح السنتر، وبيوصلك كود على الصفحة دي تستلم بيه.",
  local: "المدرس بيوصّل بنفسه، وبتدفع له وقت الاستلام.",
  carrier: "شركة الشحن بتستلم من المدرس وتوصّل لك، وسعر التوصيل لسه مش متحدد.",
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
  if (kind === "buy" && !book.price_cents) return { ok: false, error: "السعر لسه مش محدد. اطلب الكتاب والمدرس هيكلّمك." };
  if (kind === "buy" && book.stock != null && Number(book.stock) <= 0) return { ok: false, error: "النسخ خلصت. اطلبه والمدرس هيبلّغك لما يوصل." };
  const existing = orderOf(bookId, studentUserId, kind);
  if (existing) return { ok: false, error: "عندك طلب على الكتاب ده بالفعل." };
  const now = nowIso();
  const orderId = id("bko");
  run(`INSERT INTO book_orders (id, book_id, student_user_id, kind, status, note, price_cents, currency, mode, handover_code, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    orderId, bookId, studentUserId, kind, "requested", note ?? null, book.price_cents ?? null, book.currency, "centre", handoverCode(), now, now);
  addOrderEvent(orderId, "requested", studentUserId, null);
  return { ok: true, status: "requested" };
}

/** كود التسليم: 6 أرقام بيقولها الطالب للمدرس في السنتر. */
function handoverCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function addOrderEvent(orderId: string, status: string, actorUserId?: string | null, note?: string | null) {
  try {
    run(`INSERT INTO book_order_events (id, order_id, status, actor_user_id, note, created_at) VALUES (?,?,?,?,?,?)`,
      id("boe"), orderId, status, actorUserId ?? null, note ?? null, nowIso());
  } catch { /* السجل مش بيمنع الطلب */ }
}

export function orderEvents(orderId: string) {
  try {
    return all<any>(`SELECT e.*, u.full_name AS actor_name FROM book_order_events e
                        LEFT JOIN users u ON u.id = e.actor_user_id
                       WHERE e.order_id = ? ORDER BY e.created_at ASC LIMIT 100`, orderId);
  } catch { return []; }
}

/** تفاصيل طلب واحد: الكتاب ومدرسه والطالب، عشان الصفحتين (الطالب والمدرس) تقراها من مكان واحد. */
export function orderDetail(orderId: string) {
  return get<any>(
    `SELECT o.*, b.title, b.description, b.cover_asset_id, b.price_cents AS book_price_cents,
            b.owner_user_id AS teacher_id, t.full_name AS teacher_name,
            s.full_name AS student_name, s.phone AS student_phone, c.title AS course_title
       FROM book_orders o
       JOIN books b ON b.id = o.book_id
       LEFT JOIN users t ON t.id = b.owner_user_id
       LEFT JOIN users s ON s.id = o.student_user_id
       LEFT JOIN courses c ON c.id = b.course_id
      WHERE o.id = ?`, orderId);
}

/** الطالب بيغيّر طريقة الاستلام والعنوان، وده مسموح قبل ما الطلب يبقى جاهز. */
export function setOrderMode(orderId: string, studentUserId: string, input: { mode: string; gov?: string | null; address?: string | null; phone?: string | null }) {
  const row = get<any>(`SELECT status FROM book_orders WHERE id = ? AND student_user_id = ?`, orderId, studentUserId);
  if (!row) return 0;
  if (["ready", "delivered", "canceled"].includes(String(row.status))) return 0;
  const mode = ["centre", "local", "carrier"].includes(input.mode) ? input.mode : "centre";
  if (mode === "carrier" && !carrierEnabled()) return 0;
  const delivery = mode === "centre" ? 0 : deliveryCentsFor(input.gov);
  const changed = run(`UPDATE book_orders SET mode = ?, gov = ?, address = ?, phone = ?, delivery_cents = ?, updated_at = ? WHERE id = ?`,
    mode, mode === "centre" ? null : input.gov ?? null, mode === "centre" ? null : input.address ?? null,
    mode === "centre" ? null : input.phone ?? null, delivery, nowIso(), orderId).changes;
  return changed;
}

/** الطالب بيلغي طلبه بنفسه قبل ما يبقى جاهز للتسليم. */
export function cancelOrderByStudent(orderId: string, studentUserId: string, reason?: string | null) {
  const row = get<any>(`SELECT status FROM book_orders WHERE id = ? AND student_user_id = ?`, orderId, studentUserId);
  if (!row) return 0;
  if (["ready", "delivered", "canceled"].includes(String(row.status))) return 0;
  const changed = run(`UPDATE book_orders SET status = 'canceled', cancel_reason = ?, updated_at = ? WHERE id = ?`,
    reason ?? null, nowIso(), orderId).changes;
  if (changed) addOrderEvent(orderId, "canceled", studentUserId, reason ?? null);
  return changed;
}

/** تسليم في السنتر: المدرس بيكتب كود الطالب، والطلب بيقفل لما الكود يطابق. */
export function handOverWithCode(ownerUserId: string, orderId: string, code: string) {
  const row = get<any>(
    `SELECT o.id, o.handover_code, o.mode, o.status FROM book_orders o JOIN books b ON b.id = o.book_id
      WHERE o.id = ? AND b.owner_user_id = ?`, orderId, ownerUserId);
  if (!row) return { ok: false as const, error: "الطلب مش موجود." };
  if (String(row.status) === "delivered") return { ok: false as const, error: "الطلب متسلّم بالفعل." };
  if (String(row.handover_code ?? "") !== code.trim()) return { ok: false as const, error: "الكود مش مطابق لكود الطالب." };
  run(`UPDATE book_orders SET status = 'delivered', updated_at = ? WHERE id = ?`, nowIso(), orderId);
  addOrderEvent(orderId, "delivered", ownerUserId, "تسليم في السنتر بالكود");
  return { ok: true as const };
}

export function setOrderStatus(ownerUserId: string, orderId: string, status: string) {
  const allowed = Object.keys(BOOK_ORDER_STATUS);
  if (!allowed.includes(status)) return 0;
  const row = get<any>(`SELECT o.id FROM book_orders o JOIN books b ON b.id = o.book_id WHERE o.id = ? AND b.owner_user_id = ?`, orderId, ownerUserId);
  if (!row) return 0;
  const changed = run(`UPDATE book_orders SET status = ?, updated_at = ? WHERE id = ?`, status, nowIso(), orderId).changes;
  if (changed) addOrderEvent(orderId, status, ownerUserId, null);
  return changed;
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
