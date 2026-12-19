import { Alert, Empty, Money, PageHead, SectionCard, Pct } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { METHOD_KINDS, adminWalletData } from "@/lib/wallet";
import {
  approveTopupAction, rejectTopupAction, saveMethodAction, deleteMethodAction,
  saveMoneySettingsAction, saveTeacherMoneyAction, payoutAction, savePayoutDayAction,
} from "./actions";
import { StyledSelect } from "@/components/StyledSelect";
import { ar, poundsText } from "@/lib/format";
import { Copyable } from "@/components/Copyable";

export const metadata = { title: "الفلوس | نِلِمّها" };

export default async function AdminWallet() {
  await requireAdminArea("/app/admin/wallet", ["admin"]);
  // كل أرقام الصفحة في رحلتين لقاعدة البيانات بدل رحلة لكل استعلام
  const { topups, methods, subs, settlement, money, payoutDay: payDay } = adminWalletData();

  return (
    <div className="page">
      <PageHead title="الفلوس" sub="الشحن، طرق الدفع، العمولة، ومستحقات كل مدرس، كلها من هنا." />

      <div className="grid-kpi" style={{ marginBottom: 14 }}>
        <div className="stat-tile"><div className="st-label">طلبات شحن مستنية</div><div className="st-value">{ar(topups.length)}</div></div>
        <div className="stat-tile"><div className="st-label">عمولة المنصة الافتراضية</div><div className="st-value"><Pct value={money.commission_default} /></div></div>
        <div className="stat-tile"><div className="st-label">اشتراك المدرس المباشر</div><div className="st-value"><Money cents={money.direct_monthly_cents} /></div></div>
        <div className="stat-tile"><div className="st-label">اشتراكات مؤكدة</div><div className="st-value">{ar(subs.length)}</div></div>
      </div>

      <SectionCard title="طلبات الشحن المستنية">
        {topups.length === 0 ? <Empty title="مفيش طلبات مستنية" hint="أي طالب يشحن هيظهر هنا للمراجعة." /> : (
          <div className="stack gap-8">
            {topups.map((t) => (
              <div key={t.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
                <div className="row between">
                  <span className="small strong">{t.student_name} · {t.student_phone ?? "بدون رقم"}</span>
                  <Money cents={Number(t.amount_cents)} />
                </div>
                <div className="xs muted">{t.method_label} · {t.reference || "بدون مرجع"} · {String(t.created_at).slice(0, 16).replace("T", " ")}</div>
                <div className="row gap-8" style={{ flexWrap: "wrap", alignItems: "center" }}>
                  {t.proof_asset_id ? (
                    <a href={`/api/files/${t.proof_asset_id}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">افتح الصورة</a>
                  ) : <span className="xs muted">مفيش صورة مرفوعة</span>}
                  <form action={approveTopupAction}><input type="hidden" name="topupId" value={t.id} /><SubmitButton className="btn btn-primary btn-sm">أكّد وأضف الرصيد</SubmitButton></form>
                  <form action={rejectTopupAction} className="row gap-8">
                    <input type="hidden" name="topupId" value={t.id} />
                    <input className="input input-sm" name="reason" placeholder="سبب الرفض" />
                    <SubmitButton className="btn btn-outline btn-sm">ارفض</SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="طرق الدفع بتاعة المنصة">
        <div className="stack gap-8" style={{ marginBottom: 12 }}>
          {methods.length === 0 ? <Alert tone="warn">مفيش طرق مضافة. أي طريقة مش مضافة مش هتظهر للطالب خالص.</Alert> :
            methods.map((m) => (
              <div key={m.id} className="row between soft-panel" style={{ padding: "8px 10px" }}>
                <span className="small">
                  <strong>{m.label}</strong>
                  <span className="xs muted" style={{ display: "block" }}>{m.owner_kind === "platform" ? "المنصة" : "مدرس"} · {m.account_value ? <Copyable value={m.account_value} /> : "بدون بيانات"}</span>
                </span>
                <form action={deleteMethodAction}><input type="hidden" name="methodId" value={m.id} /><SubmitButton className="btn btn-outline btn-sm">حذف</SubmitButton></form>
              </div>
            ))}
        </div>
        <form action={saveMethodAction} className="form-grid-2">
          <label className="field"><span className="label">النوع</span>
            <StyledSelect className="input" name="kind" defaultValue="vodafone_cash">
              {METHOD_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </StyledSelect>
          </label>
          <label className="field"><span className="label">الاسم الظاهر</span><input className="input" name="label" placeholder="فودافون كاش، نِلِمّها" required /></label>
          <label className="field"><span className="label">الرقم أو العنوان</span><input className="input" name="account_value" placeholder="010xxxxxxxx" /></label>
          <label className="field"><span className="label">تعليمات للطالب</span><input className="input" name="instructions" placeholder="حوّل على الرقم ده واكتب المرجع" /></label>
          <SubmitButton className="btn btn-primary btn-block">أضف طريقة</SubmitButton>
        </form>
      </SectionCard>

      <SectionCard title="أرقام المنصة (قابلة للتعديل)">
        <form action={saveMoneySettingsAction} className="form-grid-2">
          <label className="field"><span className="label">نسبة عمولة المنصة</span><input className="input" name="commission_default" type="number" step="0.5" defaultValue={money.commission_default} /></label>
          <label className="field"><span className="label">اشتراك شهري للاستلام المباشر (ج.م)</span><input className="input" name="direct_monthly_cents" type="number" step="1" defaultValue={money.direct_monthly_cents / 100} /></label>
          <label className="field"><span className="label">الباقة المجانية، عدد كورسات</span><input className="input" name="plan_free_courses" type="number" defaultValue={money.plan_free_courses} /></label>
          <label className="field"><span className="label">الباقة المجانية، عدد طلاب</span><input className="input" name="plan_free_students" type="number" defaultValue={money.plan_free_students} /></label>
          <label className="field"><span className="label">سعر الباقة المدفوعة (ج.م)</span><input className="input" name="plan_paid_price_cents" type="number" defaultValue={money.plan_paid_price_cents / 100} /></label>
          <label className="field"><span className="label">سعر باقة فريق المدرس (ج.م)</span><input className="input" name="plan_academy_price_cents" type="number" defaultValue={money.plan_academy_price_cents / 100} /></label>
          <SubmitButton className="btn btn-primary btn-block">احفظ الأرقام</SubmitButton>
        </form>
      </SectionCard>

      <SectionCard title={`التسوية والمستحقات · يوم الصرف ${ar(payDay)}`}>
        <form action={savePayoutDayAction} className="stack gap-8" style={{ marginBottom: 14 }}>
          <label className="field" style={{ margin: 0 }}>
            <span className="label">يوم الصرف في الشهر</span>
            <input className="input" name="payout_day" type="number" min={1} max={28} defaultValue={payDay} />
          </label>
          <SubmitButton className="btn btn-outline btn-block">احفظ اليوم</SubmitButton>
        </form>
        <div className="stack gap-10">
          {settlement.map((t: any) => (
            <div key={t.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
              <div className="row between" style={{ flexWrap: "wrap" }}>
                <span className="small strong">{t.full_name}</span>
                <span className="xs muted">
                  محفظة: {poundsText(t.credit / 100)} · عليه للمنصة: {poundsText(t.owedToPlatform / 100)} · الصافي: {poundsText(t.net / 100)}
                </span>
              </div>
              <div className="xs muted">
                مبيعات مباشرة {poundsText(t.directGross / 100)} (عمولة مستحقة {poundsText(t.directDebt / 100)}) · مبيعات محفظة {poundsText(t.walletGross / 100)} (عمولة مخصومة {poundsText(t.walletCommission / 100)}) · اتصرف قبل كده {poundsText(t.paidNet / 100)}
              </div>
              <div className="stack gap-10">
                <form action={saveTeacherMoneyAction} className="stack gap-8">
                  <input type="hidden" name="userId" value={t.id} />
                  <label className="field" style={{ margin: 0 }}>
                    <span className="label">نسبة العمولة %</span>
                    <input className="input" name="commission_rate" type="number" step="0.5" defaultValue={t.rate} />
                  </label>
                  <label className="field" style={{ margin: 0 }}>
                    <span className="label">الباقة</span>
                    <StyledSelect className="input" name="plan" defaultValue={t.plan}>
                      <option value="free">مجاني</option>
                      <option value="paid">Pro</option>
                      <option value="academy">Premium</option>
                    </StyledSelect>
                  </label>
                  <SubmitButton className="btn btn-outline btn-block">احفظ نسبة العمولة والباقة</SubmitButton>
                </form>
                <form action={payoutAction} className="stack gap-8">
                  <input type="hidden" name="ownerId" value={t.id} />
                  <input className="input" name="deduction" type="number" placeholder="خصم (ج.م)" title="خصم من المستحق للمنصة (ج.م)" />
                  <input className="input" name="method" placeholder="طريقة الدفع" />
                  <input className="input" name="reference" placeholder="مرجع التحويل" />
                  <SubmitButton className="btn btn-primary btn-block">سجّل تحويل الصافي</SubmitButton>
                </form>
              </div>
              {t.payouts.length > 0 && (
                <div className="xs muted">
                  آخر تحويل: {Math.round(Number(t.payouts[0].net_cents || t.payouts[0].amount_cents) / 100)} ج
                  {Number(t.payouts[0].deduction_cents) ? ` (خصم ${Math.round(Number(t.payouts[0].deduction_cents) / 100)} ج)` : ""}
                  {t.payouts[0].confirmed_at ? " · المدرس أكّد الاستلام" : " · لسه ما أكّدش الاستلام"}
                </div>
              )}
            </div>
          ))}
          {!settlement.length && <Empty title="مفيش مدرسين" />}
        </div>
      </SectionCard>

      <SectionCard title="الاشتراكات">
        {subs.length === 0 ? <Empty title="مفيش اشتراكات مؤكدة" /> : (
          <div className="stack gap-6">
            {subs.map((s) => (
              <div key={s.id} className="row between" style={{ padding: "8px 2px", borderBottom: "1px solid var(--line)" }}>
                <span className="small">
                  {s.student_name} · {s.student_phone ?? "—"}
                  <span className="xs muted" style={{ display: "block" }}>{s.course_title} · {s.teacher_name} · {String(s.created_at).slice(0, 10)} · {s.method_key === "purchase" ? "محفظة" : "تحويل"}</span>
                </span>
                <Money cents={Number(s.amount_cents)} />
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
