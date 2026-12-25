import Link from "next/link";
import { BookOpen, Receipt } from "@/components/icons";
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
      />

      <section className="card">
        <div className="card-head">
          <h3>طلبات الكتب</h3>
          <span className="row gap-10" style={{ alignItems: "center" }}>
            <span className="xs muted">{orders.length ? countN(orders.length, "order") : "مفيش"}</span>
            <Link href="/app/student/books" className="btn btn-outline btn-sm">روح للمتجر</Link>
          </span>
        </div>
        <div className="card-body stack gap-8">
          {orders.length === 0 ? (
            <Empty title="مفيش طلبات لسه" hint="اختار كتاب من المتجر واطلبه، والطلب هيظهر هنا بحالته." icon={<Receipt size={20} />} action={<Link href="/app/student/books" className="btn btn-primary btn-sm">روح للمتجر</Link>} />
          ) : orders.map((o) => {
            // سطر واحد بيقول للطالب هو واقف فين، لكل حالة في النظام.
            const HINTS: Record<string, string> = {
              pending_teacher: "المدرس بيراجع الطلب دلوقتي.",
              accepted: "المدرس وافق على الطلب، كلّمه لاستلام الكتاب.",
              preparing: "الكتاب بيتجهز عند المدرس.",
              ready: "الكتاب جاهز للاستلام، كلّم المدرس.",
              out_for_delivery: "الكتاب خرج للتوصيل.",
              delivered: "الكتاب اتسلّم.",
              rejected: "المدرس رفض الطلب، تقدر تطلب كتاب تاني.",
              cancelled: "الطلب اتلغى.",
            };
            const hint = HINTS[o.status] ?? "الطلب اتسجل.";
            return (
            <div key={o.id} className="soft-panel stack gap-8 order-card">
              <div className="order-top">
                <span className="row gap-10" style={{ alignItems: "center", minWidth: 0 }}>
                  {o.cover_asset_id ? <img src={`/api/files/${o.cover_asset_id}`} alt="" className="book-thumb" /> : <span className="book-thumb store-thumb-none"><BookOpen size={18} /></span>}
                  <span className="stack gap-2" style={{ minWidth: 0 }}>
                    <Link href={`/app/student/orders/${o.id}`} className="strong order-title">{o.title}</Link>
                    <span className="xs muted">{o.teacher_name ?? "مدرس"} · {fmtDate(o.created_at)}</span>
                  </span>
                </span>
                <span className="row gap-6" style={{ alignItems: "center", flex: "0 0 auto" }}>
                  <span className="badge">{o.kind === "buy" ? "شراء" : "طلب"}</span>
                  <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>
                    {BOOK_ORDER_STATUS[o.status] ?? o.status}
                  </span>
                </span>
              </div>
              <p className="xs muted" style={{ margin: 0 }}>{hint}</p>
              <div className="order-foot">
                {o.price_cents ? <Price cents={o.price_cents} /> : <span className="xs muted">السعر مع المدرس</span>}
                <Link href={`/app/student/orders/${o.id}`} className="btn btn-outline btn-sm">تفاصيل الطلب</Link>
              </div>
            </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
