import Link from "next/link";
import { Alert, Empty, PageHead, Price } from "@/components/ui";
import { BookOpen } from "@/components/icons";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { BookCover } from "@/components/BookCover";
import { all } from "@/lib/db";
import { agree, ar, countN, fmtDate } from "@/lib/format";
import { BOOK_ORDER_ACTION, BOOK_ORDER_STATUS, booksOf, ordersFor } from "@/lib/books";
import { createBookAction, setOrderStatusAction, setStockAction, toggleBookAction } from "./actions";
import ClearDraft from "./ClearDraft";

/**
 * كتب المدرس: بيضيف كتاب أو ملزمة ويحدد كورسها، والسعر اختياري، لو سيبه فاضي
 * الصفحة بتقول «السعر يتحدد مع المدرس» ومفيش رقم من عندنا. وبيتابع طلبات
 * الطلاب ويغيّر حالتها (طلب جديد → اتأكد → اتسلّم، أو اتلغى).
 */
// مسح الفلاتر = نفس الصفحة بدون أي معاملات بحث.
const BOOKS_LIST = "/app/teacher/books";

export default async function TeacherBooksPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string; q?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/books", ["teacher", "teacher_team"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const books = booksOf(user.id);
  const orders = ordersFor(user.id);
  const byBook = new Map<string, number>();
  for (const o of orders) byBook.set(o.book_id, (byBook.get(o.book_id) ?? 0) + 1);

  // حالة الكتاب مشتقة من بياناته نفسها، مش مخزّنة مرتين.
  const statusOf = (b: any) => (!b.is_active ? "hidden" : b.status === "draft" ? "draft" : b.stock === 0 ? "out" : "published");
  const STATUS_LABEL: Record<string, string> = { published: "منشور", draft: "مسودة", out: "نفدت النسخ", hidden: "مخفي مؤقتًا" };
  const q = String(sp.q ?? "").trim().toLowerCase();
  const statusFilter = String(sp.status ?? "");
  const shown = books.filter((b) => {
    if (q && !String(b.title ?? "").toLowerCase().includes(q)) return false;
    if (statusFilter && statusOf(b) !== statusFilter) return false;
    return true;
  });
  const pendingOrders = orders.filter((o) => o.status === "pending_teacher");
  // نسخ المسودة والمخفي مش متاحة للبيع، فمش بتتعد في العدّاد
  const totalCopies = books.filter((b) => statusOf(b) !== "draft" && statusOf(b) !== "hidden").reduce((a, b) => a + (b.stock == null ? 0 : Number(b.stock)), 0);
  const published = books.filter((b) => statusOf(b) === "published").length;

  return (
    <div className="page stack gap-16">
      <PageHead
        title="الكتب والملازم"
        sub="أضف كتبك وملازمك، وحدّد سعرها لو ليها سعر، وطلبات الطلاب بتوصلك هنا."
        actions={<Link href="/app/teacher/books/new" className="btn btn-primary btn-sm">إضافة كتاب</Link>}
      />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.saved ? <ClearDraft /> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <div className="grid-3">
        <div className="stat-card"><span className="stat-num">{ar(published)}</span><span className="stat-lbl">{agree(published, { one: "كتاب منشور", two: "كتابان منشوران", few: "كتب منشورة", many: "كتاب منشور" })}</span></div>
        <div className="stat-card"><span className="stat-num">{ar(pendingOrders.length)}</span><span className="stat-lbl">{agree(pendingOrders.length, { one: "طلب محتاج إجراء", two: "طلبان محتاجان إجراء", few: "طلبات محتاجة إجراء", many: "طلب محتاج إجراء" })}</span></div>
        <div className="stat-card"><span className="stat-num">{ar(totalCopies)}</span><span className="stat-lbl">{agree(totalCopies, { one: "نسخة متاحة", two: "نسختان متاحتان", few: "نسخ متاحة", many: "نسخة متاحة" })}</span></div>
      </div>

      {pendingOrders.length > 0 ? (
        <section className="card">
          <div className="card-head"><h3>طلبات محتاجة إجراء</h3><span className="xs muted">{countN(pendingOrders.length, "order")}</span></div>
          <div className="card-body stack gap-8">
            {pendingOrders.slice(0, 5).map((o) => (
              <Link key={o.id} href={`/app/teacher/books/orders/${o.id}`} className="row between gap-8 wrap pending-row">
                <span className="row gap-8 wrap" style={{ alignItems: "center" }}>
                  <span className="strong small">{o.title}</span>
                  <span className="badge badge-warn">{BOOK_ORDER_STATUS[o.status] ?? o.status}</span>
                </span>
                <span className="xs muted">{o.full_name} · {fmtDate(o.created_at)}</span>
              </Link>
            ))}
            <Link href="/app/teacher/orders" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }}>عرض كل الطلبات</Link>
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-head"><h3>كتبك</h3><span className="xs muted">{shown.length ? countN(shown.length, "book") : "مفيش"}</span></div>
        <div className="card-body stack gap-10">
          <form key={`${q}|${statusFilter}`} className="row gap-8 wrap" method="get">
            <input className="input input-sm" name="q" defaultValue={sp.q ?? ""} placeholder="ابحث باسم الكتاب" style={{ flex: 1, minWidth: 180 }} />
            <select className="select select-sm" name="status" defaultValue={statusFilter} style={{ width: 160 }}>
              <option value="">كل الحالات</option>
              <option value="published">منشور</option>
              <option value="draft">مسودة</option>
              <option value="out">نفدت النسخ</option>
              <option value="hidden">مخفي مؤقتًا</option>
            </select>
            <button className="btn btn-outline btn-sm" type="submit" style={{ width: "auto", flex: "0 0 auto" }}>فلتر</button>
            {q || statusFilter ? <Link href={BOOKS_LIST} scroll={false} className="btn btn-ghost btn-sm">مسح</Link> : null}
          </form>
        <div className="stack gap-8">
          {shown.length === 0 ? <Empty
            title={books.length ? "مفيش كتاب بالفلتر ده" : "لسه مفيش كتب"}
            hint={books.length ? "جرّب فلتر تاني أو امسح البحث." : "أول كتاب تضيفه هيظهر هنا، وكل الطلاب هيشوفوه في المتجر."}
            icon={<BookOpen size={18} />}
            action={books.length
              ? <Link href={BOOKS_LIST} scroll={false} className="btn btn-outline btn-sm">امسح الفلتر</Link>
              : <Link href="/app/teacher/books/new" className="btn btn-primary btn-sm">ضيف كتاب</Link>}
          /> : shown.map((b) => (
            <div key={b.id} className="soft-panel book-row">
              {/* الغلاف بنفس نسبة غلاف الكورس (16:9) وفي أول الكارت */}
              {b.cover_asset_id
                ? <img src={`/api/files/${b.cover_asset_id}`} alt="" className="cover" />
                : <BookCover title={b.title} subject={b.subject ?? b.course_title} />}
              <div className="book-row-body">
              <div className="book-top">
                <div className="book-title-wrap">
                  <span className="strong book-title">{b.title}</span>
                  <div className="row gap-6 wrap">
                    {b.price_cents ? <Price cents={b.price_cents} /> : <span className="badge badge-warn">السعر يتحدد مع المدرس</span>}
                    <span className={`badge ${statusOf(b) === "published" ? "badge-success" : statusOf(b) === "out" ? "badge-warn" : ""}`}>{STATUS_LABEL[statusOf(b)]}</span>
                  </div>
                </div>
              </div>
              <div className="small muted book-meta">{b.subject ? `${b.subject} · ` : ""}{b.course_title ?? "من غير كورس"} · {b.stock == null ? "من غير حد للنسخ" : `${ar(b.stock)} نسخة`}</div>
              <div className="book-foot">
                <span className="xs muted">{b.author ? `${b.author} · ` : ""}{byBook.get(b.id) ? `${ar(byBook.get(b.id) as number)} طلب` : "مفيش طلبات"} · تاريخ الإضافة {fmtDate(b.created_at)}</span>
                <span className="row gap-6 wrap book-actions">
                  <form action={setStockAction} className="row gap-6" style={{ alignItems: "center" }}>
                    <input type="hidden" name="bookId" value={b.id} />
                    <input className="input input-sm" name="stock" type="number" min={0} step={1} inputMode="numeric"
                      defaultValue={b.stock == null ? "" : String(b.stock)} placeholder="من غير حد" style={{ width: 110 }} aria-label="عدد النسخ" />
                    <SubmitButton className="btn btn-sm btn-outline">حفظ النسخ</SubmitButton>
                  </form>
                  <form action={toggleBookAction}>
                    <input type="hidden" name="bookId" value={b.id} />
                    <input type="hidden" name="active" value={b.is_active ? "0" : "1"} />
                    <SubmitButton className={`btn btn-sm ${b.is_active ? "btn-danger-soft" : "btn-outline"}`}>{b.is_active ? "وقف الكتاب" : "رجّعه متاح"}</SubmitButton>
                  </form>
                </span>
              </div>
              </div>
            </div>
          ))}
        </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>طلبات الطلاب</h3><span className="xs muted">{orders.length ? countN(orders.length, "order") : "مفيش"}</span></div>
        <div className="card-body stack gap-8">
          {orders.length === 0 ? <Empty title="مفيش طلبات لسه" hint="لما طالب يطلب كتاب، الطلب بيظهر هنا وحالته «طلب جديد»." /> : orders.map((o) => (
            <div key={o.id} className="soft-panel stack gap-8 order-row">
              <div className="order-top">
                <Link href={`/app/teacher/books/orders/${o.id}`} className="strong small order-title">{o.title}</Link>
                <span className="row gap-6 wrap">
                  <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>{BOOK_ORDER_STATUS[o.status] ?? o.status}</span>
                  {o.kind === "buy" ? <span className="badge">شراء</span> : null}
                </span>
              </div>
              <div className="xs muted">{o.full_name} · {fmtDate(o.created_at)}</div>
              <div className="row gap-6 wrap">
                {((o.status === "pending_teacher" ? ["accepted", "cancelled"]
                  : o.status === "accepted" ? ["delivered", "cancelled"]
                  : []) as string[]).map((st) => (
                  <form key={st} action={setOrderStatusAction}>
                    <input type="hidden" name="orderId" value={o.id} />
                    <input type="hidden" name="status" value={st} />
                    <SubmitButton className={`btn btn-sm ${st === "cancelled" ? "btn-danger-soft" : "btn-outline"}`}>{BOOK_ORDER_ACTION[st] ?? BOOK_ORDER_STATUS[st]}</SubmitButton>
                  </form>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
