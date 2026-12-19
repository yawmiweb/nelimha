import Link from "next/link";
import { BookOpen, Search } from "lucide-react";
import { Alert, Empty, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { BOOK_ORDER_STATUS, storeBooksForStudent } from "@/lib/books";
import { countN, fmtDate } from "@/lib/format";
import { placeOrderAction } from "./actions";

/**
 * متجر كتب الطالب: كل كتاب من كورساتك، بغلافه واسم مدرسه ومادته وسعره وحالة نسخه.
 * البحث والفلتر بالمادة من نفس الصفحة، وحالة طلبك ظاهرة على الكارت نفسه
 * عشان ما تحاولش تطلب حاجة طلبتها قبل كده.
 */
export default async function StudentBooksPage({ searchParams }: {
  searchParams: Promise<{ sent?: string; error?: string; q?: string; subject?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/books");
  const q = sp.q?.trim() ?? "";
  const subjectKey = sp.subject ?? "";
  const allBooks = storeBooksForStudent(user.id);

  const myOrders = new Map<string, any>();
  for (const b of allBooks) {
    const o = get<any>(`SELECT * FROM book_orders WHERE book_id = ? AND student_user_id = ? ORDER BY created_at DESC LIMIT 1`, b.id, user.id);
    if (o) myOrders.set(b.id, o);
  }

  // فلتر المادة من الكتب المعروضة نفسها: مفيش مادة فاضية في الشريط.
  const subjects = Array.from(new Set(allBooks.map((b) => b.subject).filter(Boolean))) as string[];
  const books = allBooks.filter((b) => {
    if (subjectKey && b.subject !== subjectKey) return false;
    if (!q) return true;
    const hay = `${b.title} ${b.teacher_name ?? ""} ${b.course_title ?? ""}`;
    return hay.includes(q);
  });
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, subject: subjectKey, ...patch })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/app/student/books?${s}` : "/app/student/books";
  };

  return (
    <div className="page stack gap-16">
      <PageHead
        title="متجر الكتب"
        sub="كتب وملازم مدرسين كورساتك، بأسعارهم وحالة نسخهم."
        actions={<Link href="/app/student/orders" className="btn btn-outline btn-sm">طلباتي</Link>}
      />
      {sp.sent ? <Alert tone="success">{sp.sent === "buy" ? "تم إرسال طلب الشراء، المدرس هيتواصل معاك لتأكيد التسليم." : "تم إرسال الطلب، المدرس هيكلّمك."}</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      {allBooks.length === 0 ? (
        <Empty
          title="مفيش كتب متاحة ليك دلوقتي"
          hint="لما مدرس من كورساتك يضيف كتاب أو ملزمة، هتلاقيه هنا."
          action={<Link href="/app/student/courses" className="btn btn-outline btn-sm">كورساتي</Link>}
        />
      ) : (
        <>
          <div className="store-bar">
            <form className="store-search" action="/app/student/books">
              {subjectKey ? <input type="hidden" name="subject" value={subjectKey} /> : null}
              <Search size={15} />
              <input className="input input-sm" name="q" defaultValue={q} placeholder="ابحث باسم الكتاب أو المدرس" />
              <button className="btn btn-outline btn-sm" type="submit">بحث</button>
            </form>
            <span className="xs muted">{books.length === allBooks.length ? countN(allBooks.length, "book") : `${countN(books.length, "book")} من ${countN(allBooks.length, "book")}`}</span>
          </div>

          {subjects.length > 1 ? (
            <div className="chips">
              <Link href={qs({ subject: undefined })} className={`chip${!subjectKey ? " active" : ""}`}>كل المواد</Link>
              {subjects.map((s) => (
                <Link key={s} href={qs({ subject: s })} className={`chip${subjectKey === s ? " active" : ""}`}>{s}</Link>
              ))}
            </div>
          ) : null}

          {books.length === 0 ? (
            <Empty title="مفيش كتاب بالاسم ده" hint="جرّب كلمة تانية أو اختار «كل المواد»." action={<Link href="/app/student/books" className="btn btn-outline btn-sm">امسح البحث</Link>} />
          ) : (
            <div className="store-grid">
              {books.map((b) => {
                const order = myOrders.get(b.id);
                const soldOut = b.stock != null && Number(b.stock) <= 0;
                return (
                  <section key={b.id} className="card store-card">
                    <div className="card-body stack gap-10">
                      <div className="store-head">
                        {b.cover_asset_id
                          ? <img src={`/api/files/${b.cover_asset_id}`} alt="" className="store-thumb" />
                          : <span className="store-thumb store-thumb-none"><BookOpen size={18} /></span>}
                        <div className="stack gap-2" style={{ minWidth: 0 }}>
                          <h3 className="store-title">{b.title}</h3>
                          <span className="small muted book-meta">{b.teacher_name ?? "مدرس"} · {b.subject ?? b.course_title}</span>
                        </div>
                        {soldOut ? <span className="badge">النسخ خلصت</span> : null}
                      </div>
                      {b.description ? <p className="small store-desc">{b.description}</p> : null}
                      <div className="store-foot">
                        {b.price_cents ? <Price cents={b.price_cents} /> : <span className="badge badge-warn">السعر يتحدد مع المدرس</span>}
                        <span className="xs muted">{b.stock == null ? "من غير حد للنسخ" : `${b.stock} نسخة`}</span>
                      </div>
                      {order ? (
                        <div className="store-order">
                          <span className={`badge ${order.status === "delivered" ? "badge-success" : order.status === "canceled" ? "" : "badge-warn"}`}>
                            {BOOK_ORDER_STATUS[order.status] ?? order.status}
                          </span>
                          <span className="xs muted">{order.kind === "buy" ? "شريت" : "طلبت"} في {fmtDate(order.created_at)}</span>
                        </div>
                      ) : soldOut ? (
                        <span className="xs muted">مش متاح للطلب دلوقتي.</span>
                      ) : (
                        <div className="row gap-8 wrap">
                          {b.price_cents ? (
                            <form action={placeOrderAction}>
                              <input type="hidden" name="bookId" value={b.id} />
                              <input type="hidden" name="kind" value="buy" />
                              <SubmitButton className="btn btn-primary btn-sm">اشتري الكتاب</SubmitButton>
                            </form>
                          ) : null}
                          <form action={placeOrderAction}>
                            <input type="hidden" name="bookId" value={b.id} />
                            <input type="hidden" name="kind" value="request" />
                            <SubmitButton className={`btn btn-sm ${b.price_cents ? "btn-outline" : "btn-primary"}`}>اطلب الكتاب</SubmitButton>
                          </form>
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
      <p className="xs muted">الدفع مش على المنصة: المدرس هو اللي بيستلم ويسلّم الكتاب، والمنصة بتوصّل الطلب بس.</p>
    </div>
  );
}
