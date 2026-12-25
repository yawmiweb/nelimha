import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import Link from "next/link";
import { Alert, Empty, Money, PageHead, Price } from "@/components/ui";
import { PlatformCover } from "@/components/PlatformCover";
import { ProofUpload } from "@/components/ProofUpload";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { balanceOf, visibleMethods, walletHistory, myTopups } from "@/lib/wallet";
import { ar, badgeClass, fmtDate, label, money } from "@/lib/format";
import { History, Receipt, Wallet } from "@/components/icons";
import { topupRequestAction } from "./actions";
import { Copyable } from "@/components/Copyable";

// التطويل في نص محفوظ بيخلي الكلمة تبان مش مفهومة على الخط الصغير، فبيتشال وقت العرض.
const plainLabel = (v?: string | null) => String(v ?? "").replace(/\u0640/g, "").trim();

export const metadata = { title: "المحفظة | نِلِمّها" };

export default async function StudentWallet({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/wallet");
  const balance = balanceOf(user.id);
  const methods = visibleMethods(null);
  const txns = walletHistory(user.id);
  // طلبات الاشتراك ظاهرة هنا كمان: دي الصفحة اللي الطالب بيروح لها للفلوس،
  // وصفحة الطلب فيها رقم الطلب وبيانات التحويل اللي محتاجها.
  const orders = all<any>(
    `SELECT o.id, o.reference, o.status, o.amount_cents, o.created_at, c.title AS course_title
     FROM subscription_orders o LEFT JOIN courses c ON c.id = o.course_id
     WHERE o.student_user_id = ? ORDER BY o.created_at DESC LIMIT 20`, user.id);
  // طلب الاشتراك مالوش صفحة تفاصيل؛ لينك التفاصيل كان بيوّدي على 404. بنعرض حالته هنا
  // وبنوديه على صفحة الدفع بس لو لسه محتاج يدفع.
  const PAYABLE = ["awaiting_payment", "proof_uploaded", "under_review"];
  const topups = myTopups(user.id);
  const pending = topups.filter((t) => t.status === "pending");
  const confirmedTotal = topups.filter((t) => t.status === "approved" || t.status === "confirmed").reduce((a: number, t: any) => a + Number(t.amount_cents ?? 0), 0);

  return (
    <div className="page">
      <PageHead title="المحفظة" sub="رصيدك، وطلبات الشحن اللي مستنية التأكيد، وطلبات اشتراكك." />
      <div style={{ marginBottom: 16 }}>
        {methods.length === 0
          ? <PlatformCover variant="wallet" compact title="محفظتك" line="الشحن بيتظبط مع الدعم، واشتراك الكورس شغال عادي" cta="اطلب طريقة شحن" href="/app/support" />
          : <PlatformCover variant="wallet" compact />}
      </div>

      {sp.error ? <div style={{ marginBottom: 12 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {sp.ok ? <div style={{ marginBottom: 12 }}><Alert tone="success">طلب الشحن وصل، وهيتأكد ويتضاف للرصيد.</Alert></div> : null}

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="form-grid kpi-grid">
          <div className="row gap-12 soft-panel" style={{ alignItems: "center", padding: "10px 12px" }}>
            <span className="bal-ico" aria-hidden="true"><Wallet size={18} /></span>
            <div>
              <div className="xs muted">رصيدك الحالي</div>
              <div className="strong" style={{ fontSize: 24, color: "var(--primary)", lineHeight: 1.3 }}><Price cents={balance} /></div>
            </div>
          </div>
          <div className="row gap-12 soft-panel" style={{ alignItems: "center", padding: "10px 12px" }}>
            <span className="bal-ico" aria-hidden="true"><Receipt size={18} /></span>
            <div>
              <div className="xs muted">إجمالي الشحن المتأكد</div>
              <div className="strong" style={{ fontSize: 24, color: "var(--primary)", lineHeight: 1.3 }}><Price cents={confirmedTotal} /></div>
            </div>
          </div>
          <div className="row gap-12 soft-panel" style={{ alignItems: "center", padding: "10px 12px" }}>
            <span className="bal-ico" aria-hidden="true"><History size={18} /></span>
            <div>
              <div className="xs muted">طلبات شحن مستنية</div>
              <div className="strong" style={{ fontSize: 24, color: "var(--primary)", lineHeight: 1.3 }}>{ar(pending.length)} طلب</div>
            </div>
          </div>
        </div>
      </div>

      {pending.length > 0 && (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="card-head"><h3>طلبات شحن مستنية التأكيد</h3><History size={16} color="var(--accent)" /></div>
          <div className="stack gap-8">
            {pending.map((t) => (
              <div key={t.id} className="row between soft-panel" style={{ padding: "8px 10px" }}>
                <span className="small">{plainLabel(t.method_label)} · {t.reference || "بدون مرجع"}</span>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  {t.proof_asset_id ? (
                    <a href={`/api/files/${t.proof_asset_id}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">صورة التحويل</a>
                  ) : null}
                  <Money cents={Number(t.amount_cents)} />
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* طلبات الشحن اللي اتقرر فيها: الطالب لازم يشوف إن طلبه اترفض وليه. */}
      {topups.some((t: any) => t.status !== "pending") ? (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="card-head"><h3>طلبات شحن سابقة</h3><History size={16} color="var(--accent)" /></div>
          <div className="stack gap-8">
            {topups.filter((t: any) => t.status !== "pending").slice(0, 8).map((t: any) => (
              <div key={t.id} className="stack gap-2 soft-panel" style={{ padding: "8px 10px" }}>
                <div className="row between wrap gap-8">
                  <span className="small">{plainLabel(t.method_label) || "شحن المحفظة"} · {t.reference || "بدون مرجع"}</span>
                  <span className="row gap-8" style={{ alignItems: "center" }}>
                    <Money cents={Number(t.amount_cents)} />
                    <span className={`badge ${t.status === "approved" || t.status === "confirmed" ? "badge-success" : "badge-warn"}`}>
                      {t.status === "approved" || t.status === "confirmed" ? "اتعتمد" : "اترفض"}
                    </span>
                  </span>
                </div>
                {t.status === "rejected" && t.reject_reason ? (
                  <span className="xs" style={{ color: "var(--danger-ink)" }}>سبب الرفض: {t.reject_reason}</span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div id="topup" className="card card-pad" style={{ marginBottom: 14, scrollMarginTop: 90 }}>
        <div className="card-head"><h3>طرق الشحن</h3><Wallet size={16} color="var(--accent)" /></div>
        {methods.length === 0 ? (
          <>
            <Alert tone="warn">مفيش طرق شحن متاحة دلوقتي. افتح تذكرة دعم وإحنا نرتب معاك الشحن.</Alert>
            <div className="row" style={{ marginTop: 10 }}><Link href="/app/support" className="btn btn-outline btn-sm">افتح تذكرة دعم</Link></div>
          </>
        ) : (
          <form action={topupRequestAction} className="stack gap-12">
            <fieldset className="field">
              <span className="label">طريقة الشحن</span>
              <div className="stack gap-8">
                {methods.map((m, i) => (
                  <label key={m.id} className="pay-opt">
                    <input type="radio" name="methodId" value={m.id} defaultChecked={i === 0} required />
                    <span className="pay-opt-body">
                      <span className="small strong">{m.label}</span>
                      {m.instructions ? <span className="xs muted" style={{ display: "block" }}>{m.instructions}</span> : null}
                      {m.account_value ? <span style={{ display: "block", marginTop: 4 }}><Copyable value={m.account_value} /></span> : null}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="form-grid-2">
              <label className="field"><span className="label">المبلغ (ج.م)</span><ArabicNumberInput name="amount" placeholder="500" required /></label>
              <label className="field"><span className="label">المرجع أو رقم العملية</span><input className="input" name="reference" placeholder="رقم التحويل أو كود فوري" /></label>
            </div>
            <label className="field"><span className="label">ملاحظة (اختياري)</span><input className="input" name="note" placeholder="مثال: حوّلت من رقم والدي" /></label>
            <Alert tone="info">بعد ما تحوّل، ارفع صورة التحويل واكتب المرجع. الإدارة أو المدرس بيأكدوا التحويل والرصيد بيتضاف.</Alert>
            <ProofUpload name="proof" submitLabel="أرسل طلب الشحن" />
          </form>
        )}
      </div>

      {orders.length ? (
        <div className="card card-pad">
          <div className="card-head"><h3>طلبات الاشتراك</h3><Receipt size={16} color="var(--accent)" /></div>
          <div className="stack gap-8">
            {orders.map((o) => (
              <div key={o.id} className="row between gap-8" style={{ padding: "8px 2px", borderBottom: "1px solid var(--line)" }}>
                <span className="small">
                  {o.course_title ?? "كورس"}
                  <span className="xs muted" style={{ display: "block" }}>{fmtDate(String(o.created_at))} · {money(o.amount_cents)}</span>
                </span>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  <span className={`badge ${badgeClass(String(o.status))}`}>{label(String(o.status))}</span>
                  {PAYABLE.includes(String(o.status)) && o.course_id
                    ? <Link href={`/app/student/subscribe/${o.course_id}`} className="btn btn-outline btn-sm">كمّل الدفع</Link>
                    : null}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="card card-pad">
        <div className="card-head"><h3>الحركات</h3><Receipt size={16} color="var(--accent)" /></div>
        {txns.length === 0 ? <Empty title="مفيش حركات لسه" hint="أول شحن هيظهر هنا بالطريقة والمرجع." icon={<Wallet size={20} />} action={<Link href="/app/support" className="btn btn-primary btn-sm">اطلب شحن</Link>} /> : (
          <div className="stack gap-8">
            {txns.map((t) => (
              <div key={t.id} className="row between" style={{ padding: "8px 2px", borderBottom: "1px solid var(--line)" }}>
                <span className="small">
                  {t.kind === "topup" ? "شحن" : t.kind === "purchase" ? "شراء كورس" : t.kind === "payout" ? "تحويل مستحق" : "تسوية"}
                  {t.method_label ? ` · ${t.method_label}` : ""}
                  {t.reference ? ` · ${t.reference}` : ""}
                  <span className="xs muted" style={{ display: "block" }}>{fmtDate(String(t.created_at))}</span>
                </span>
                <span className="small strong" style={{ color: Number(t.amount_cents) >= 0 ? "var(--pos)" : "var(--neg)" }}>
                  {Number(t.amount_cents) >= 0 ? "+" : "−"}<Price cents={Math.abs(Number(t.amount_cents))} />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
