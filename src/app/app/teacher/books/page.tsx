import { Alert, Empty, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { ar, countN, fmtDate } from "@/lib/format";
import { BOOK_ORDER_ACTION, BOOK_ORDER_STATUS, booksOf, ordersFor } from "@/lib/books";
import { createBookAction, setOrderStatusAction, toggleBookAction } from "./actions";

/**
 * كتب المدرس: بيضيف كتاب أو ملزمة ويحدد كورسها، والسعر اختياري — لو سيبه فاضي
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
      <PageHead title="الكتب والملازم" sub="أضف كتبك وملازمك، وحدّد سعرها لو ليها سعر — وطلبات الطلاب بتوصلك هنا." />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section className="card card-pad">
        <h3 style={{ fontSize: "1rem" }}>إضافة كتاب</h3>
        <form action={createBookAction} className="form-grid" style={{ marginTop: 10 }}>
          <label className="field"><span className="label">اسم الكتاب</span><input className="input" name="title" required placeholder="مثال: ملزمة التفاضل والتكامل" /></label>
          <label className="field">
            <span className="label">الكورس</span>
            <select className="input" name="courseId" defaultValue="">
              <option value="">من غير كورس (مش هيظهر للطلاب)</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
            <span className="field-hint">الكتاب بيظهر لطلاب الكورس المشتركين بس.</span>
          </label>
          <label className="field"><span className="label">المؤلف (اختياري)</span><input className="input" name="author" placeholder="اسم المؤلف" /></label>
          <label className="field"><span className="label">السعر بالجنيه (اختياري)</span><input className="input" name="price" type="number" min={0} step={1} placeholder="سيبه فاضي لو السعر مش محدد" /><span className="field-hint">لو سبته فاضي، الطالب بيطلب الكتاب والسعر بيتحدد معاك.</span></label>
          <label className="field"><span className="label">عدد النسخ (اختياري)</span><input className="input" name="stock" type="number" min={0} step={1} placeholder="سيبه فاضي لو مفيش حد" /></label>
          <label className="field"><span className="label">وصف (اختياري)</span><input className="input" name="description" placeholder="سطرين عن الكتاب" /></label>
          <div style={{ gridColumn: "1 / -1" }}><SubmitButton className="btn btn-primary">أضف الكتاب</SubmitButton></div>
        </form>
      </section>

      <section className="card">
        <div className="card-head"><h3>كتبك</h3><span className="xs muted">{books.length ? countN(books.length, "book") : "مفيش"}</span></div>
        <div className="card-body stack gap-8">
          {books.length === 0 ? <Empty title="لسه مفيش كتب" hint="أول كتاب تضيفه هيظهر هنا، وطلاب كورسه هيشوفوه في صفحة الكتب." /> : books.map((b) => (
            <div key={b.id} className="soft-panel stack gap-6">
              <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  <span className="strong">{b.title}</span>
                  {b.price_cents ? <Price cents={b.price_cents} /> : <span className="badge badge-warn">السعر يتحدد مع المدرس</span>}
                  {b.is_active ? null : <span className="badge">موقوف</span>}
                </span>
                <span className="xs muted">{b.course_title ?? "من غير كورس"} · {b.stock == null ? "من غير حد للنسخ" : `${ar(b.stock)} نسخة`}</span>
              </div>
              <div className="row between wrap gap-8">
                <span className="xs muted">{b.author ? `${b.author} · ` : ""}{byBook.get(b.id) ? `${ar(byBook.get(b.id) as number)} طلب` : "مفيش طلبات"} · اتضاف {fmtDate(b.created_at)}</span>
                <form action={toggleBookAction}>
                  <input type="hidden" name="bookId" value={b.id} />
                  <input type="hidden" name="active" value={b.is_active ? "0" : "1"} />
                  <SubmitButton className={`btn btn-sm ${b.is_active ? "btn-danger-soft" : "btn-outline"}`}>{b.is_active ? "وقف الكتاب" : "رجّعه متاح"}</SubmitButton>
                </form>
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
                  <span className="strong small">{o.title}</span>
                  <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "canceled" ? "" : "badge-warn"}`}>{BOOK_ORDER_STATUS[o.status] ?? o.status}</span>
                  <span className="xs muted">{o.kind === "buy" ? "شراء" : "طلب"}</span>
                </span>
                <span className="xs muted">{o.full_name} · {fmtDate(o.created_at)}</span>
              </div>
              <div className="row gap-6 wrap">
                {((o.status === "requested" ? ["confirmed", "canceled"]
                  : o.status === "confirmed" ? ["delivered", "canceled"]
                  : []) as string[]).map((st) => (
                  <form key={st} action={setOrderStatusAction}>
                    <input type="hidden" name="orderId" value={o.id} />
                    <input type="hidden" name="status" value={st} />
                    <SubmitButton className={`btn btn-sm ${st === "canceled" ? "btn-danger-soft" : "btn-outline"}`}>{BOOK_ORDER_ACTION[st] ?? BOOK_ORDER_STATUS[st]}</SubmitButton>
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
