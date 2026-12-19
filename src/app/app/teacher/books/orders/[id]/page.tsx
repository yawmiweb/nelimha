import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { BOOK_ORDER_MODE, BOOK_ORDER_STATUS, BOOK_REJECT_REASONS, orderDetail, orderEvents } from "@/lib/books";
import { orderMoney } from "@/lib/book-money";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { handOverAction, moveOrderAction, rejectOrderAction } from "./actions";

/** الخطوة اللي بعدها في الطلب، ومن مين. الترتيب واحد ومكتوب مرة واحدة. */
// الحالات هنا هي نفس الحالات المخزّنة فعلًا في book_orders، مفيش قاموس تاني.
// الإلغاء مش من ناحية المدرس: عنده «رفض الطلب» بسبب وبيرجّع النسخة للمخزون.
// الإلغاء بيفضل من ناحية الطالب، وحالته بتتعرض زي ما هي في سجل الطلب وصفحته.
const NEXT: Record<string, string[]> = {
  pending_teacher: ["accepted"],
  accepted: ["preparing"],
  preparing: ["ready"],
  ready: ["delivered"],
  out_for_delivery: ["delivered"],
};
const ACTION_LABEL: Record<string, string> = {
  accepted: "اقبل الطلب", preparing: "ابدأ التجهيز", ready: "جاهز للاستلام", delivered: "سجّل التسليم", cancelled: "إلغاء الطلب",
};

/**
 * طلب كتاب من ناحية المدرس: بيانات الطالب، طريقة الاستلام، والخطوة اللي بعدها.
 * التسليم في السنتر بيتقفل بكود الطالب، مش بزرار «اتسلّم» من غير تحقق.
 */
export default async function TeacherOrderPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireTeacherArea(`/app/teacher/books/orders/${id}`, ["teacher", "teacher_team"]);
  const o = orderDetail(id);
  if (!o || o.teacher_id !== user.id) notFound();
  const events = orderEvents(id);
  const money = orderMoney(o);
  const mode = String(o.mode ?? "centre");
  const next = NEXT[String(o.status)] ?? [];

  return (
    <div className="stack gap-16">
      <PageHead
        title={o.title}
        sub={`${o.student_name ?? "طالب"} · ${BOOK_ORDER_MODE[mode] ?? "استلام من السنتر"} · ${fmtDate(o.created_at)}`}
        actions={<Link href="/app/teacher/books" className="btn btn-outline btn-sm">رجوع للكتب</Link>}
      />

      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3>الطلب</h3>
            <span className={`badge ${o.status === "delivered" ? "badge-success" : o.status === "cancelled" ? "" : "badge-warn"}`}>
              {BOOK_ORDER_STATUS[o.status] ?? o.status}
            </span>
          </div>
          <div className="card-body stack gap-8">
            <div className="row between"><span className="small muted">الطالب</span><span className="small strong">{o.student_name ?? "طالب"}</span></div>
            <div className="row between"><span className="small muted">الموبايل</span><span className="small">{o.phone ?? o.student_phone ?? "مش متحدد"}</span></div>
            <div className="row between"><span className="small muted">طريقة الاستلام</span><span className="small strong">{BOOK_ORDER_MODE[mode] ?? "استلام من السنتر"}</span></div>
            {mode !== "centre" ? (
              <>
                <div className="row between"><span className="small muted">المحافظة</span><span className="small">{o.gov ?? "مش متحدد"}</span></div>
                <div className="row between"><span className="small muted">العنوان</span><span className="small">{o.address ?? "مش متحدد"}</span></div>
              </>
            ) : null}
            <div className="row between"><span className="small muted">النوع</span><span className="small">{o.kind === "buy" ? "شراء" : "طلب"}</span></div>
            <div className="row between"><span className="small muted">سعر الكتاب</span>{money.bookCents != null ? <Price cents={money.bookCents} /> : <span className="small">السعر معاك</span>}</div>
            <div className="row between">
              <span className="small muted">التوصيل</span>
              {money.deliveryFree ? <span className="small strong">مجاني (استلام من السنتر)</span>
                : money.deliveryKnown ? <Price cents={money.deliveryCents as number} />
                : <span className="badge badge-warn">مش متحدد</span>}
            </div>
            <div className="row between">
              <span className="strong">الإجمالي</span>
              {money.totalKnown ? <Price cents={money.totalCents as number} /> : <span className="small muted">{money.totalReason === "no_book_price" ? "السعر معاك" : "بيتحدد لما التوصيل يتحدد"}</span>}
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h3>الخطوة اللي بعدها</h3></div>
          <div className="card-body stack gap-10">
            {next.length === 0 ? (
              <p className="small muted">{o.status === "delivered" ? "الطلب اتسلّم وخلص." : o.status === "rejected" ? "الطلب مرفوض، مفيش خطوة عليه." : o.status === "cancelled" ? "الطلب اتلغى، مفيش خطوة عليه." : "مفيش خطوة متاحة للطلب في حالته الحالية."}</p>
            ) : (
              <div className="row gap-8 wrap">
                {next.map((st) => (
                  <form key={st} action={moveOrderAction}>
                    <input type="hidden" name="orderId" value={id} />
                    <input type="hidden" name="status" value={st} />
                    <SubmitButton className={`btn btn-sm ${st === "cancelled" ? "btn-danger-soft" : "btn-primary"}`}>{ACTION_LABEL[st] ?? BOOK_ORDER_STATUS[st]}</SubmitButton>
                  </form>
                ))}
              </div>
            )}

            {["pending_teacher", "accepted", "preparing"].includes(String(o.status)) ? (
              <form action={rejectOrderAction} className="stack gap-8" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <input type="hidden" name="orderId" value={id} />
                <span className="label">رفض الطلب</span>
                <select className="input" name="reason" defaultValue="out_of_stock">
                  {Object.entries(BOOK_REJECT_REASONS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
                <input className="input" name="note" placeholder="توضيح للطالب (اختياري)" />
                <span className="field-hint">الرفض بيرجّع النسخة للمخزون لو كانت محجوزة، والطالب بيشوف السبب على طلبه.</span>
                <SubmitButton className="btn btn-danger-soft btn-sm">ارفض الطلب</SubmitButton>
              </form>
            ) : null}

            {mode === "centre" && ["ready", "preparing", "accepted"].includes(String(o.status)) ? (
              <form action={handOverAction} className="stack gap-8" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <span className="label">كود التسليم</span>
                <input className="input" name="code" placeholder="6 أرقام" inputMode="numeric" maxLength={6} />
                <span className="field-hint">الطالب بيقول الكود اللي على صفحة طلبه. التسليم بيتسجل لما الكود يطابق.</span>
                <SubmitButton className="btn btn-primary btn-sm">سجّل التسليم</SubmitButton>
              </form>
            ) : null}

            {mode !== "centre" ? <span className="xs muted">التسليم بيتم معاك للطالب، وسجّله هنا لما تسلّمه.</span> : null}
            <p className="xs muted" style={{ margin: 0 }}>الفلوس بتتاخد من الطالب وقت الاستلام. سعر التوصيل بيتحدد من إعدادات المنصة لما يبقى معتمد.</p>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3>سجل الطلب</h3></div>
        <div className="card-body stack gap-8">
          {events.map((e: any) => (
            <div key={e.id} className="row between wrap gap-8">
              <span className="small strong">{BOOK_ORDER_STATUS[e.status] ?? e.status}</span>
              <span className="xs muted">{e.actor_name ? `${e.actor_name} · ` : ""}{fmtDateTime(e.created_at)}</span>
            </div>
          ))}
          {events.length === 0 ? <p className="small muted">مفيش تحديثات لسه.</p> : null}
        </div>
      </section>
    </div>
  );
}
