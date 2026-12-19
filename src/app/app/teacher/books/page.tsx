import Link from "next/link";
import { Alert, Empty, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { ar, countN, fmtDate } from "@/lib/format";
import { BOOK_ORDER_ACTION, BOOK_ORDER_STATUS, booksOf, ordersFor } from "@/lib/books";
import { createBookAction, setOrderStatusAction, setStockAction, toggleBookAction } from "./actions";
import ClearDraft from "./ClearDraft";

/**
 * كتب المدرس: بيضيف كتاب أو ملزمة ويحدد كورسها، والسعر اختياري، لو سيبه فاضي
 * الصفحة بتقول «السعر يتحدد مع المدرس» ومفيش رقم من عندنا. وبيتابع طلبات
 * الطلاب ويغيّر حالتها (طلب جديد → اتأكد → اتسلّم، أو اتلغى).
 */
export default async function TeacherBooksPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/books", ["teacher", "teacher_team"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const books = booksOf(user.id);
  const orders = ordersFor(user.id);
  const byBook = new Map<string, number>();
  for (const o of orders) byBook.set(o.book_id, (byBook.get(o.book_id) ?? 0) + 1);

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

      <section className="card">
        <div className="card-head"><h3>كتبك</h3><span className="xs muted">{books.length ? countN(books.length, "book") : "مفيش"}</span></div>
        <div className="card-body stack gap-8">
          {books.length === 0 ? <Empty title="لسه مفيش كتب" hint="أول كتاب تضيفه هيظهر هنا، وكل الطلاب هيشوفوه في المتجر." /> : books.map((b) => (
            <div key={b.id} className="soft-panel stack gap-6">
              <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  {b.cover_asset_id ? <img src={`/api/files/${b.cover_asset_id}`} alt="" className="book-thumb" /> : null}
                  <span className="strong">{b.title}</span>
                  {b.price_cents ? <Price cents={b.price_cents} /> : <span className="badge badge-warn">السعر يتحدد مع المدرس</span>}
                  {b.is_active ? null : <span className="badge">موقوف</span>}
                </span>
                <span className="small muted book-meta">{b.subject ? `${b.subject} · ` : ""}{b.course_title ?? "من غير كورس"} · {b.stock == null ? "من غير حد للنسخ" : `${ar(b.stock)} نسخة`}</span>
              </div>
              <div className="row between wrap gap-8">
                <span className="xs muted">{b.author ? `${b.author} · ` : ""}{byBook.get(b.id) ? `${ar(byBook.get(b.id) as number)} طلب` : "مفيش طلبات"} · اتضاف {fmtDate(b.created_at)}</span>
                <span className="row gap-6 wrap">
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
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>طلبات الطلاب</h3><span className="xs muted">{orders.length ? countN(orders.length, "order") : "مفيش"}</span></div>
        <div className="card-body stack gap-8">
          {orders.length === 0 ? <Empty title="مفيش طلبات لسه" hint="لما طالب يطلب كتاب، الطلب بيظهر هنا وحالته «طلب جديد»." /> : orders.map((o) => (
            <div key={o.id} className="soft-panel stack gap-6">
              <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  <Link href={`/app/teacher/books/orders/${o.id}`} className="strong small">{o.title}</Link>
                  <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>{BOOK_ORDER_STATUS[o.status] ?? o.status}</span>
                  {o.kind === "buy" ? <span className="xs muted">شراء</span> : null}
                </span>
                <span className="xs muted">{o.full_name} · {fmtDate(o.created_at)}</span>
              </div>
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
