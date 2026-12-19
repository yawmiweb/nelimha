import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Alert, Empty, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { BOOK_ORDER_STATUS, booksForStudent } from "@/lib/books";
import { fmtDate } from "@/lib/format";
import { placeOrderAction } from "./actions";

/**
 * كتب الطالب: الكتب اللي مدرسين كورساته عرضوها. لو ليه سعر بيبان وبيقدر
 * يشتريه، ولو من غير سعر بيطلبه والمدرس بيكلّمه. حالة طلبه ظاهرة على الكارت.
 */
export default async function StudentBooksPage({ searchParams }: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/books");
  const books = booksForStudent(user.id);
  const myOrders = new Map<string, any>();
  for (const b of books) {
    const o = get<any>(`SELECT * FROM book_orders WHERE book_id = ? AND student_user_id = ? ORDER BY created_at DESC LIMIT 1`, b.id, user.id);
    if (o) myOrders.set(b.id, o);
  }

  return (
    <div className="page stack gap-16">
      <PageHead title="الكتب والملازم" sub="كتب وملازم مدرسين كورساتك، اطلبها أو اشتريها من هنا." />
      {sp.sent ? <Alert tone="success">{sp.sent === "buy" ? "تم إرسال طلب الشراء، المدرس هيتواصل معاك لتأكيد التسليم." : "تم إرسال الطلب، المدرس هيكلّمك."}</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      {books.length === 0 ? (
        <Empty title="مفيش كتب متاحة ليك دلوقتي" hint="لما مدرس من كورساتك يضيف كتاب أو ملزمة، هتلاقيه هنا." action={<Link href="/app/student/courses" className="btn btn-outline btn-sm">كورساتي</Link>} />
      ) : (
        <div className="grid-2">
          {books.map((b) => {
            const order = myOrders.get(b.id);
            const soldOut = b.stock != null && Number(b.stock) <= 0;
            return (
              <section key={b.id} className="card">
                <div className="card-head"><h3 className="row gap-8" style={{ alignItems: "center" }}>{b.cover_asset_id ? <img src={`/api/files/${b.cover_asset_id}`} alt="" className="book-thumb" /> : <BookOpen size={16} />} {b.title}</h3>{b.price_cents ? <Price cents={b.price_cents} /> : <span className="badge badge-warn">السعر يتحدد مع المدرس</span>}</div>
                <div className="card-body stack gap-8">
                  <span className="small muted book-meta">{b.course_title}{b.author ? ` · ${b.author}` : ""}{soldOut ? " · النسخ خلصت" : b.stock != null ? ` · ${b.stock} نسخة` : ""}</span>
                  {b.description ? <p className="small" style={{ margin: 0 }}>{b.description}</p> : null}
                  {order ? (
                    <div className="soft-panel row between wrap gap-8" style={{ alignItems: "center" }}>
                      <span className={`badge ${order.status === "delivered" ? "badge-success" : order.status === "canceled" ? "" : "badge-warn"}`}>{BOOK_ORDER_STATUS[order.status] ?? order.status}</span>
                      <span className="xs muted">{order.kind === "buy" ? "شراء" : "طلب"} · {fmtDate(order.created_at)}</span>
                    </div>
                  ) : (
                    <div className="row gap-8 wrap">
                      {b.price_cents ? (
                        <form action={placeOrderAction}>
                          <input type="hidden" name="bookId" value={b.id} />
                          <input type="hidden" name="kind" value="buy" />
                          <SubmitButton className="btn btn-primary" >اشتري الكتاب</SubmitButton>
                        </form>
                      ) : null}
                      <form action={placeOrderAction}>
                        <input type="hidden" name="bookId" value={b.id} />
                        <input type="hidden" name="kind" value="request" />
                        <SubmitButton className={`btn ${b.price_cents ? "btn-outline" : "btn-primary"}`}>اطلب الكتاب</SubmitButton>
                      </form>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
      <p className="xs muted">الدفع مش على المنصة: المدرس هو اللي بيستلم ويسلّم الكتاب، والمنصة بتوصّل الطلب بس.</p>
    </div>
  );
}
