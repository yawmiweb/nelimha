import Link from "next/link";
import { requireRoles } from "@/lib/access";
import { Empty, PageHead, Price } from "@/components/ui";
import { BOOK_ORDER_STATUS, ordersForStudent } from "@/lib/books";
import { countN, fmtDate } from "@/lib/format";

/**
 * طلباتي: كل كتاب طلبته أو اشتريته، وحالته واسم مدرسه والسعر وتاريخ الطلب.
 * الحالة وصف («تم التسليم»)، والزرار اللي بيرجّعك للمتجر أمر.
 */
export default async function StudentOrdersPage() {
  const user = await requireRoles(["student"], "/app/student/orders");
  const orders = ordersForStudent(user.id);

  return (
    <div className="stack gap-16">
      <PageHead
        title="طلباتي"
        sub="كل كتاب طلبته، وحالته وصلت لفين، ولو لسه بيتجهز بتلاقيه هنا."
        actions={<Link href="/app/student/books" className="btn btn-outline btn-sm">روح للمتجر</Link>}
      />

      <section className="card">
        <div className="card-head"><h3>طلبات الكتب</h3><span className="xs muted">{orders.length ? countN(orders.length, "order") : "مفيش"}</span></div>
        <div className="card-body stack gap-8">
          {orders.length === 0 ? (
            <Empty title="مفيش طلبات لسه" hint="اختار كتاب من المتجر واطلبه، والطلب هيظهر هنا بحالته." />
          ) : orders.map((o) => (
            <div key={o.id} className="soft-panel row between wrap gap-10" style={{ alignItems: "center" }}>
              <span className="row gap-10" style={{ alignItems: "center", minWidth: 0 }}>
                {o.cover_asset_id ? <img src={`/api/files/${o.cover_asset_id}`} alt="" className="book-thumb" /> : null}
                <span className="stack gap-2" style={{ minWidth: 0 }}>
                  <Link href={`/app/student/orders/${o.id}`} className="strong">{o.title}</Link>
                  <span className="xs muted">{o.teacher_name ?? "مدرس"} · {o.kind === "buy" ? "شراء" : "طلب"} · {fmtDate(o.created_at)}</span>
                </span>
              </span>
              <span className="row gap-10" style={{ alignItems: "center" }}>
                {o.price_cents ? <Price cents={o.price_cents} /> : <span className="xs muted">السعر مع المدرس</span>}
                <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>
                  {BOOK_ORDER_STATUS[o.status] ?? o.status}
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
