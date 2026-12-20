import Link from "next/link";
import { Empty, PageHead, Price } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { BOOK_ORDER_MODE, BOOK_ORDER_STATUS } from "@/lib/books";
import { orderMoney } from "@/lib/book-money";
import { countN, fmtDate } from "@/lib/format";

/**
 * طلبات الكتب من كل المدرسين: الحالة، طريقة الاستلام، المحافظة، والفلوس.
 * أي رقم لسه مش متحدد بيتكتب «مش متحدد»، مفيش صفر ولا رقم من عندنا.
 */
const FILTERS: Record<string, { label: string; where: string }> = {
  open: { label: "الشغال", where: "o.status IN ('pending_teacher','accepted','preparing','ready')" },
  delivered: { label: "المتسلّم", where: "o.status = 'delivered'" },
  canceled: { label: "الملغي", where: "o.status = 'cancelled'" },
  all: { label: "الكل", where: "1=1" },
};

export default async function AdminBookOrdersPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const sp = await searchParams;
  const scope = FILTERS[sp.scope ?? ""] ? String(sp.scope) : "open";
  await requireAdminArea("/app/admin/book-orders", ["admin"]);
  const rows = all<any>(
    `SELECT o.*, b.title, t.full_name AS teacher_name, s.full_name AS student_name
       FROM book_orders o
       JOIN books b ON b.id = o.book_id
       LEFT JOIN users t ON t.id = b.owner_user_id
       LEFT JOIN users s ON s.id = o.student_user_id
      WHERE ${FILTERS[scope].where}
      ORDER BY o.created_at DESC LIMIT 300`
  );
  const counts = all<any>(`SELECT status, COUNT(*) c FROM book_orders GROUP BY status`);
  const byStatus = new Map(counts.map((r: any) => [String(r.status), Number(r.c)]));
  const total = counts.reduce((n: number, r: any) => n + Number(r.c), 0);

  return (
    <div className="stack gap-16">
      <PageHead
        title="طلبات الكتب"
        sub="كل طلب كتاب على المنصة: حالته، طريقة استلامه، وفلوسه. الأرقام اللي لسه مش متحددة مكتوبة «مش متحدد»."
      />

      <div className="row gap-8 wrap">
        {Object.entries(FILTERS).map(([k, f]) => (
          <Link key={k} href={`/app/admin/book-orders?scope=${k}`} className={`chip${scope === k ? " active" : ""}`}>
            {f.label}{k === "all" ? ` · ${countN(total, "order")}` : ""}
          </Link>
        ))}
        <span className="xs muted">طلب جديد {byStatus.get("pending_teacher") ?? 0} · جاهز للتسليم {byStatus.get("ready") ?? 0} · متسلّم {byStatus.get("delivered") ?? 0}</span>
      </div>

      <section className="card">
        <div className="card-head"><h3>الطلبات</h3><span className="xs muted">{rows.length ? countN(rows.length, "order") : "مفيش"}</span></div>
        <div className="card-body">
          {rows.length === 0 ? (
            <Empty title="مفيش طلبات في الفلتر ده" hint="جرّب «الكل» أو فلتر تاني." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الطالب</th><th>الكتاب</th><th>المدرس</th><th>الاستلام</th><th>المحافظة</th>
                    <th>سعر الكتاب</th><th>التوصيل</th><th>الحالة</th><th>التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((o: any) => {
                    const money = orderMoney(o);
                    return (
                      <tr key={o.id}>
                        <td>{o.student_name ?? "طالب"}</td>
                        <td>{o.title}</td>
                        <td>{o.teacher_name ?? "مدرس"}</td>
                        <td>{BOOK_ORDER_MODE[String(o.mode ?? "centre")] ?? "استلام من السنتر"}</td>
                        <td>{o.mode && o.mode !== "centre" ? (o.gov ?? "مش متحدد") : "مش محتاجة"}</td>
                        <td>{money.bookCents != null ? <Price cents={money.bookCents} /> : <span className="muted">مش متحدد</span>}</td>
                        <td>
                          {money.deliveryFree ? <span className="muted">مجاني</span>
                            : money.deliveryKnown ? <Price cents={money.deliveryCents as number} />
                            : <span className="muted">مش متحدد</span>}
                        </td>
                        <td><span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>{BOOK_ORDER_STATUS[o.status] ?? o.status}</span></td>
                        <td className="muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(o.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
