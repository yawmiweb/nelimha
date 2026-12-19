import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { BOOK_ORDER_MODE, BOOK_ORDER_MODE_HINT, BOOK_ORDER_STATUS, orderDetail, orderEvents } from "@/lib/books";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { carrierEnabled, orderMoney } from "@/lib/book-money";
import { cancelOrderAction, saveModeAction } from "./actions";

/**
 * طلب كتاب من ناحية الطالب: حالته في الخط الزمني، طريقة الاستلام والعنوان،
 * وسعر التوصيل (لما يكون متحدد)، وكود التسليم في السنتر.
 */
export default async function StudentOrderPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; canceled?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["student"], `/app/student/orders/${id}`);
  const o = orderDetail(id);
  if (!o || o.student_user_id !== user.id) notFound();
  const events = orderEvents(id);
  const mode = String(o.mode ?? "centre");
  const open = !["ready", "delivered", "cancelled"].includes(String(o.status));
  const money = orderMoney(o);
  const carrierOpen = carrierEnabled();

  return (
    <div className="stack gap-16">
      <PageHead
        title={o.title}
        sub={`${o.teacher_name ?? "مدرس"} · ${BOOK_ORDER_MODE[mode] ?? "استلام من السنتر"} · ${fmtDate(o.created_at)}`}
        actions={<Link href="/app/student/orders" className="btn btn-outline btn-sm">كل طلباتي</Link>}
      />

      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.canceled ? <Alert tone="success">تم إلغاء الطلب.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3>حالة الطلب</h3>
            <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>
              {BOOK_ORDER_STATUS[o.status] ?? o.status}
            </span>
          </div>
          <div className="card-body stack gap-8">
            {events.map((e: any) => (
              <div key={e.id} className="stack" style={{ gap: 2 }}>
                <div className="row between wrap gap-8">
                  <span className="small strong">{BOOK_ORDER_STATUS[e.status] ?? e.status}</span>
                  <span className="xs muted">{fmtDateTime(e.created_at)}</span>
                </div>
                {e.note ? <span className="xs muted">{e.note}</span> : null}
              </div>
            ))}
            {events.length === 0 ? <p className="small muted">مفيش تحديثات على الطلب لسه.</p> : null}
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h3>الاستلام</h3></div>
          <div className="card-body stack gap-10">
            {open ? (
              <form action={saveModeAction} className="stack gap-10">
                <input type="hidden" name="orderId" value={id} />
                {(["centre", "local", "carrier"] as const).map((m) => {
                  const off = m === "carrier" && !carrierOpen;
                  return (
                    <label key={m} className="row gap-8" style={{ alignItems: "flex-start", opacity: off ? 0.6 : 1 }}>
                      <input type="radio" name="mode" value={m} defaultChecked={mode === m} disabled={off} />
                      <span className="stack" style={{ gap: 2 }}>
                        <span className="small strong">{BOOK_ORDER_MODE[m]}{off ? <span className="badge" style={{ marginInlineStart: 8 }}>مقفول دلوقتي</span> : null}</span>
                        <span className="xs muted">{off ? "هيتفتح لما سعر التوصيل يتحدد." : BOOK_ORDER_MODE_HINT[m]}</span>
                      </span>
                    </label>
                  );
                })}
                <div className="form-grid-1">
                  <label className="field">
                    <span className="label">المحافظة</span>
                    <input className="input" name="gov" defaultValue={o.gov ?? ""} placeholder="القاهرة" />
                  </label>
                  <label className="field">
                    <span className="label">العنوان</span>
                    <input className="input" name="address" defaultValue={o.address ?? ""} placeholder="الشارع، رقم العمارة، الدور" />
                  </label>
                  <label className="field">
                    <span className="label">رقم الموبايل <span className="opt">اختياري</span></span>
                    <input className="input" name="phone" defaultValue={o.phone ?? ""} placeholder="01xxxxxxxxx" inputMode="tel" />
                  </label>
                </div>
                <SubmitButton className="btn btn-primary btn-sm">احفظ طريقة الاستلام</SubmitButton>
                <span className="xs muted">العنوان والمحافظة بنستخدمهم في التوصيل بس. لو بتستلم من السنتر مش هتحتاجهم.</span>
              </form>
            ) : (
              <div className="stack gap-6">
                <span className="small strong">{BOOK_ORDER_MODE[mode] ?? "استلام من السنتر"}</span>
                {mode !== "centre" && o.address ? <span className="small muted">{o.gov} · {o.address}</span> : null}
                <span className="xs muted">مش متاح تغيير طريقة الاستلام بعد ما الطلب يبقى جاهز.</span>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3>الحساب</h3></div>
        <div className="card-body stack gap-8">
          <div className="row between"><span className="small muted">سعر الكتاب</span>{money.bookCents != null ? <Price cents={money.bookCents} /> : <span className="small">السعر مع المدرس</span>}</div>
          <div className="row between">
            <span className="small muted">التوصيل</span>
            {money.deliveryFree ? <span className="small strong">مجاني</span>
              : money.deliveryKnown ? <Price cents={money.deliveryCents as number} />
              : <span className="badge badge-warn">مش متحدد</span>}
          </div>
          <div className="row between">
            <span className="strong">الإجمالي</span>
            {money.totalKnown ? <Price cents={money.totalCents as number} /> : <span className="small muted">{money.totalReason === "no_book_price" ? "السعر مع المدرس" : "بيتحدد لما التوصيل يتحدد"}</span>}
          </div>
          <p className="xs muted" style={{ margin: 0 }}>الدفع مش على المنصة: بتدفع للمدرس وقت الاستلام أو في السنتر.</p>
        </div>
      </section>

      {mode === "centre" && o.handover_code && ["ready", "accepted", "preparing"].includes(String(o.status)) ? (
        <section className="card">
          <div className="card-head"><h3>كود التسليم في السنتر</h3></div>
          <div className="card-body stack gap-6">
            <span className="strong" style={{ fontSize: "1.6rem", letterSpacing: ".12em" }}>{o.handover_code}</span>
            <span className="xs muted">قول الرقم ده للمدرس وقت الاستلام، وهو بيسجّل التسليم بيه.</span>
          </div>
        </section>
      ) : null}

      {["pending_teacher", "accepted", "preparing"].includes(String(o.status)) ? (
        <section className="card">
          <div className="card-head"><h3>إلغاء الطلب</h3></div>
          <div className="card-body stack gap-8">
            <form action={cancelOrderAction} className="row gap-8 wrap" style={{ alignItems: "center" }}>
              <input type="hidden" name="orderId" value={id} />
              <input className="input" name="reason" placeholder="سبب الإلغاء (اختياري)" style={{ maxWidth: 320 }} />
              <SubmitButton className="btn btn-danger-soft btn-sm">إلغاء الطلب</SubmitButton>
            </form>
            <span className="xs muted">الإلغاء مجاني قبل ما الطلب يبقى جاهز للتسليم.</span>
          </div>
        </section>
      ) : null}
    </div>
  );
}
