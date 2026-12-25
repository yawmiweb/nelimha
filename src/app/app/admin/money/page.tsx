import Link from "next/link";
import { Empty, Money, PageHead, SectionCard, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { pendingTopups } from "@/lib/wallet";
import { agree, ar, countPhrase, fmtDate } from "@/lib/format";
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

const ORDER_STATUS: Record<string, string> = {
  awaiting_payment: "مستني إثبات",
  proof_uploaded: "إثبات مرفوع",
  under_review: "قيد المراجعة",
  confirmed: "متأكد، الكورس اتفتح",
  rejected: "مرفوض",
  cancelled: "ملغي",
  expired: "منتهي",
};

const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "مستني إثبات من الطالب",
  proof_uploaded: "إثبات مرفوع، مستني تأكيد",
  under_review: "قيد المراجعة",
};

export default async function PendingMoney({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string }> }) {
  await requireAdminArea(P, ["admin"]);
  const sp = await searchParams;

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
  // سجل المدفوعات: كل عملية، بحالتها، بكود معاملتها، وبمين أكدها وامتى.
  // مصمم يقبل لاحقًا حالة تحقق تلقائي من بوابة من غير ما يتغير شكله.
  const ledger = all<any>(
    `SELECT o.id, o.reference, o.status, o.amount_cents, o.created_at, o.reviewed_at, o.reject_reason,
            c.title AS course_title, u.full_name AS student_name, u.phone AS student_phone,
            m.label AS method_label, m.account_value, rv.full_name AS reviewer_name,
            (SELECT asset_id FROM payment_proofs p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS proof_asset,
            (SELECT transaction_ref FROM payment_proofs p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS tx_ref
       FROM subscription_orders o
       JOIN courses c ON c.id = o.course_id
       JOIN users u ON u.id = o.student_user_id
       LEFT JOIN teacher_payment_methods m ON m.id = o.payment_method_id
       LEFT JOIN users rv ON rv.id = o.reviewed_by
      ORDER BY o.created_at DESC LIMIT 100`
  );
  const topupLedger = all<any>(
    `SELECT t.id, t.amount_cents, t.method_label, t.reference, t.status, t.created_at, t.reviewed_at, t.reject_reason,
            t.proof_asset_id, u.full_name AS student_name, u.phone AS student_phone, rv.full_name AS reviewer_name
       FROM wallet_topups t LEFT JOIN users u ON u.id = t.user_id LEFT JOIN users rv ON rv.id = t.reviewed_by
      ORDER BY t.created_at DESC LIMIT 100`
  );

  const total = topups.length + actionable.length;
  // التاب الافتراضي هو اللي فيه طلبات مستنية قرار، مش تاب فاضي.
  const defaultTab = actionable.length > 0 ? "orders" : "topups";
  const tab = ["orders", "topups", "ledger"].includes(String(sp.tab)) ? String(sp.tab) : defaultTab;

  return (
    <div className="page">
      <PageHead
        title="فلوس مستنية"
        sub={total === 0 ? "مفيش أي طلب فلوس مستني، كله متأكد." : `فيه ${countPhrase(total, "order")} ${agree(total, { one: "مستني", two: "مستنيان", few: "مستنية", many: "مستني" })} قرارك.`}
      />

      <div className="row gap-8" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <Link href={`${P}?tab=orders`} className={`btn btn-sm ${tab === "orders" ? "btn-primary" : "btn-outline"}`}>
          طلبات الاشتراك ({ar(actionable.length)})
        </Link>
        <Link href={P} className={`btn btn-sm ${tab === "topups" ? "btn-primary" : "btn-outline"}`}>
          شحن المحفظة ({ar(topups.length)})
        </Link>
        <Link href={`${P}?tab=ledger`} className={`btn btn-sm ${tab === "ledger" ? "btn-primary" : "btn-outline"}`}>
          سجل المدفوعات ({ar(ledger.length + topupLedger.length)})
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
                  <div className="xs muted">{t.method_label} · <bdi>{t.reference || "بدون مرجع"}</bdi> · <bdi>{fmtDate(String(t.created_at))}</bdi></div>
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
      ) : tab === "ledger" ? (
        <>
          <SectionCard title="سجل اشتراكات الكورسات">
            {ledger.length === 0 ? <Empty title="مفيش عمليات لسه" hint="أول ما طالب يعمل طلب اشتراك هيظهر هنا." /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>الطالب</th><th>الكورس</th><th>المبلغ</th><th>الحساب المستلم</th><th>كود المعاملة</th><th>الإثبات</th><th>الحالة</th><th>مين أكد</th></tr></thead>
                  <tbody>
                    {ledger.map((o) => (
                      <tr key={o.id}>
                        <td><div className="small strong">{o.student_name}</div><div className="xs muted">{o.student_phone ?? "غير محدد"}</div></td>
                        <td className="small">{o.course_title}<div className="xs muted"><Link href={`/app/admin/orders/${o.id}`} className="strong">{o.reference}</Link></div></td>
                        <td><Money cents={Number(o.amount_cents)} /></td>
                        <td className="xs">{o.method_label ?? "غير محدد"}{o.account_value ? <div className="muted">{o.account_value}</div> : null}</td>
                        <td className="xs">{o.tx_ref || "غير محدد"}</td>
                        <td>{o.proof_asset ? <a href={`/api/files/${o.proof_asset}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">الصورة</a> : <span className="xs muted">غير محدد</span>}</td>
                        <td><StatusBadge value={o.status} text={ORDER_STATUS[o.status] ?? o.status} />{o.reject_reason ? <div className="xs muted">{o.reject_reason}</div> : null}</td>
                        <td className="xs">{o.reviewer_name ? `${o.reviewer_name}` : "غير محدد"}<div className="muted">{o.reviewed_at ? fmtDate(String(o.reviewed_at)) : ""}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
          <SectionCard title="سجل شحن المحفظة">
            {topupLedger.length === 0 ? <Empty title="مفيش عمليات شحن" hint="أول شحن مؤكد هيظهر هنا في السجل." /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>الطالب</th><th>المبلغ</th><th>الطريقة</th><th>المرجع</th><th>الإثبات</th><th>الحالة</th><th>مين راجع</th></tr></thead>
                  <tbody>
                    {topupLedger.map((t) => (
                      <tr key={t.id}>
                        <td><div className="small strong">{t.student_name ?? "غير محدد"}</div><div className="xs muted">{t.student_phone ?? "غير محدد"}</div></td>
                        <td><Money cents={Number(t.amount_cents)} /></td>
                        <td className="xs">{t.method_label ?? "غير محدد"}</td>
                        <td className="xs">{t.reference || "غير محدد"}</td>
                        <td>{t.proof_asset_id ? <a href={`/api/files/${t.proof_asset_id}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">الصورة</a> : <span className="xs muted">غير محدد</span>}</td>
                        <td><StatusBadge value={t.status} />{t.reject_reason ? <div className="xs muted">{t.reject_reason}</div> : null}</td>
                        <td className="xs">{t.reviewer_name ?? "غير محدد"}<div className="muted">{t.reviewed_at ? fmtDate(String(t.reviewed_at)) : ""}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      ) : (
        <SectionCard title="طلبات الاشتراك المعلّقة">
          {actionable.length === 0 ? (
            <Empty title="مفيش طلبات اشتراك مستنية تأكيد" hint="أي طالب يرفع إثبات تحويل هيتحط هنا." />
          ) : (
            <div className="stack gap-8">
              {actionable.map((o) => (
                <div key={o.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
                  <div className="row wrap gap-8" style={{ alignItems: "center" }}>
                    <span className="small strong">{o.student_name} · {o.student_phone ?? "بدون رقم"}</span>
                    <span className="badge"><Money cents={Number(o.amount_cents)} /></span>
                  </div>
                  <div className="xs muted">{o.course_title} · <bdi>{o.reference}</bdi> · <bdi>{fmtDate(String(o.created_at))}</bdi></div>
                  <div className="xs muted">{STATUS_LABEL[o.status] ?? o.status}{o.tx_ref ? ` · مرجع التحويل: ${o.tx_ref}` : ""}</div>
                  <div className="stack gap-8 review-actions">
                    {o.proof_asset ? (
                      <a href={`/api/files/${o.proof_asset}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">افتح الصورة</a>
                    ) : <span className="xs muted">مفيش صورة مرفوعة</span>}
                    <form action={reviewOrderAction}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="decision" value="confirm" />
                      <input type="hidden" name="returnTo" value={P} />
                      <SubmitButton className="btn btn-primary btn-sm">أكّد وافتح الكورس</SubmitButton>
                    </form>
                    <form action={reviewOrderAction}>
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
                    <span className="xs muted" style={{ display: "block" }}><bdi>{o.reference}</bdi> · <bdi>{fmtDate(String(o.created_at))}</bdi></span>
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
