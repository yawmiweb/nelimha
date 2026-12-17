import Link from "next/link";
import { Empty, Money, PageHead, SectionCard } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { pendingTopups } from "@/lib/wallet";
import { ar, fmtDate } from "@/lib/format";
import { approveTopupAction, rejectTopupAction } from "../wallet/actions";
import { reviewOrderAction } from "../../teacher/actions";

export const metadata = { title: "فلوس مستنية | نِلِمّها" };
export const dynamic = "force-dynamic";

const P = "/app/admin/money";

type OrderRow = {
  id: string; reference: string; status: string; amount_cents: number; created_at: string;
  student_note: string | null; course_title: string; student_name: string; student_phone: string | null;
  proof_asset: string | null; tx_ref: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "مستني إثبات من الطالب",
  proof_uploaded: "إثبات مرفوع — مستني تأكيد",
  under_review: "قيد المراجعة",
};

export default async function PendingMoney({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string }> }) {
  await requireRoles(["admin"], P);
  const sp = await searchParams;
  const tab = sp.tab === "orders" ? "orders" : "topups";

  const topups = pendingTopups({ kind: "admin" });
  const orders = all<OrderRow>(
    `SELECT o.id, o.reference, o.status, o.amount_cents, o.created_at, o.student_note,
            c.title AS course_title, u.full_name AS student_name, u.phone AS student_phone,
            (SELECT asset_id FROM payment_proofs p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS proof_asset,
            (SELECT transaction_ref FROM payment_proofs p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS tx_ref
       FROM subscription_orders o
       JOIN courses c ON c.id = o.course_id
       JOIN users u ON u.id = o.student_user_id
      WHERE o.status IN ('awaiting_payment','proof_uploaded','under_review')
      ORDER BY o.created_at DESC LIMIT 100`);
  const actionable = orders.filter((o) => o.status !== "awaiting_payment");
  const awaitingProof = orders.filter((o) => o.status === "awaiting_payment");
  const total = topups.length + actionable.length;

  return (
    <div className="page">
      <PageHead
        title="فلوس مستنية"
        sub={total === 0 ? "مفيش أي طلب فلوس مستني — كله متأكد." : `فيه ${ar(total)} طلب مستني قرارك.`}
      />

      <div className="row gap-8" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <Link href={P} className={`btn btn-sm ${tab === "topups" ? "btn-primary" : "btn-outline"}`}>
          شحن المحفظة ({ar(topups.length)})
        </Link>
        <Link href={`${P}?tab=orders`} className={`btn btn-sm ${tab === "orders" ? "btn-primary" : "btn-outline"}`}>
          طلبات الاشتراك ({ar(actionable.length)})
        </Link>
      </div>

      {tab === "topups" ? (
        <SectionCard title="طلبات شحن المحفظة">
          {topups.length === 0 ? (
            <Empty title="مفيش طلبات شحن مستنية" hint="أي طالب يشحن هيتحط هنا بالصورة والمرجع." />
          ) : (
            <div className="stack gap-8">
              {topups.map((t: any) => (
                <div key={t.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
                  <div className="row between">
                    <span className="small strong">{t.student_name} · {t.student_phone ?? "بدون رقم"}</span>
                    <Money cents={Number(t.amount_cents)} />
                  </div>
                  <div className="xs muted">{t.method_label} · {t.reference || "بدون مرجع"} · {fmtDate(String(t.created_at))}</div>
                  <div className="row gap-8" style={{ flexWrap: "wrap", alignItems: "center" }}>
                    {t.proof_asset_id ? (
                      <a href={`/api/files/${t.proof_asset_id}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">افتح الصورة</a>
                    ) : <span className="xs muted">مفيش صورة مرفوعة</span>}
                    <form action={approveTopupAction}>
                      <input type="hidden" name="topupId" value={t.id} />
                      <input type="hidden" name="returnTo" value={P} />
                      <SubmitButton className="btn btn-primary btn-sm">أكّد وأضف الرصيد</SubmitButton>
                    </form>
                    <form action={rejectTopupAction} className="row gap-8">
                      <input type="hidden" name="topupId" value={t.id} />
                      <input type="hidden" name="returnTo" value={P} />
                      <input className="input input-sm" name="reason" placeholder="سبب الرفض" />
                      <SubmitButton className="btn btn-outline btn-sm">ارفض</SubmitButton>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      ) : (
        <SectionCard title="طلبات الاشتراك المعلّقة">
          {actionable.length === 0 ? (
            <Empty title="مفيش طلبات اشتراك مستنية تأكيد" hint="أي طالب يرفع إثبات تحويل هيتحط هنا." />
          ) : (
            <div className="stack gap-8">
              {actionable.map((o) => (
                <div key={o.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
                  <div className="row between">
                    <span className="small strong">{o.student_name} · {o.student_phone ?? "بدون رقم"}</span>
                    <Money cents={Number(o.amount_cents)} />
                  </div>
                  <div className="xs muted">{o.course_title} · {o.reference} · {fmtDate(String(o.created_at))}</div>
                  <div className="xs muted">{STATUS_LABEL[o.status] ?? o.status}{o.tx_ref ? ` · مرجع التحويل: ${o.tx_ref}` : ""}</div>
                  <div className="row gap-8" style={{ flexWrap: "wrap", alignItems: "center" }}>
                    {o.proof_asset ? (
                      <a href={`/api/files/${o.proof_asset}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">افتح الصورة</a>
                    ) : <span className="xs muted">مفيش صورة مرفوعة</span>}
                    <form action={reviewOrderAction}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="decision" value="confirm" />
                      <input type="hidden" name="returnTo" value={P} />
                      <SubmitButton className="btn btn-primary btn-sm">أكّد وافتح الكورس</SubmitButton>
                    </form>
                    <form action={reviewOrderAction} className="row gap-8">
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <input type="hidden" name="returnTo" value={P} />
                      <input className="input input-sm" name="reason" placeholder="سبب الرفض" />
                      <SubmitButton className="btn btn-outline btn-sm">ارفض</SubmitButton>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}

          {awaitingProof.length > 0 ? (
            <div className="stack gap-8" style={{ marginTop: 16 }}>
              <div className="small strong">مستنية إثبات التحويل من الطالب</div>
              {awaitingProof.map((o) => (
                <div key={o.id} className="row between gap-8" style={{ padding: "8px 2px", borderBottom: "1px solid var(--line)" }}>
                  <span className="small">{o.student_name} · {o.course_title}
                    <span className="xs muted" style={{ display: "block" }}>{o.reference} · {fmtDate(String(o.created_at))}</span>
                  </span>
                  <Money cents={Number(o.amount_cents)} />
                </div>
              ))}
            </div>
          ) : null}
        </SectionCard>
      )}
    </div>
  );
}
