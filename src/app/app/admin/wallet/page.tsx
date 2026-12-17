import { Alert, Empty, Money, PageHead, SectionCard } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import {
  pendingTopups, allMethods, METHOD_KINDS, moneySetting, MONEY_DEFAULTS,
  teacherMoneySettings, ownerStatement, subscriptionRecords, payoutDay, settlementList,
} from "@/lib/wallet";
import {
  approveTopupAction, rejectTopupAction, saveMethodAction, deleteMethodAction,
  saveMoneySettingsAction, saveTeacherMoneyAction, payoutAction, savePayoutDayAction,
} from "./actions";
import { StyledSelect } from "@/components/StyledSelect";
import { ar } from "@/lib/format";
import { Copyable } from "@/components/Copyable";

export const metadata = { title: "الفلوس | نِلِمّها" };

export default async function AdminWallet() {
  await requireUser("/app/admin/wallet");
  const topups = pendingTopups({ kind: "admin" });
  const methods = allMethods();
  const subs = subscriptionRecords(60);
  const settlement = settlementList().map((t: any) => ({ ...t, rate: teacherMoneySettings(t.id).commission_rate, plan: teacherMoneySettings(t.id).plan }));

  return (
    <div className="page">
      <PageHead title="الفلوس" sub="الشحن، طرق الدفع، العمولة، ومستحقات كل مدرس — كلها من هنا." />

      <div className="grid-kpi" style={{ marginBottom: 14 }}>
        <div className="stat-tile"><div className="st-label">طلبات شحن مستنية</div><div className="st-value">{ar(topups.length)}</div></div>
        <div className="stat-tile"><div className="st-label">عمولة المنصة الافتراضية</div><div className="st-value">{ar(moneySetting("commission_default"))}٪</div></div>
        <div className="stat-tile"><div className="st-label">اشتراك المدرس المباشر</div><div className="st-value"><Money cents={moneySetting("direct_monthly_cents")} /></div></div>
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
                <div className="row gap-8" style={{ flexWrap: "wrap" }}>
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
          <label className="field"><span className="label">الاسم الظاهر</span><input className="input" name="label" placeholder="فودافون كاش — نِلِمّها" required /></label>
          <label className="field"><span className="label">الرقم أو العنوان</span><input className="input" name="account_value" placeholder="010xxxxxxxx" /></label>
          <label className="field"><span className="label">تعليمات للطالب</span><input className="input" name="instructions" placeholder="حوّل على الرقم ده واكتب المرجع" /></label>
          <SubmitButton className="btn btn-primary">أضف طريقة</SubmitButton>
        </form>
      </SectionCard>

      <SectionCard title="أرقام المنصة (قابلة للتعديل)">
        <form action={saveMoneySettingsAction} className="form-grid-2">
          <label className="field"><span className="label">عمولة المنصة الافتراضية ٪</span><input className="input" name="commission_default" type="number" step="0.5" defaultValue={moneySetting("commission_default")} /></label>
          <label className="field"><span className="label">اشتراك شهري للاستلام المباشر (جنيه)</span><input className="input" name="direct_monthly_cents" type="number" step="1" defaultValue={moneySetting("direct_monthly_cents") / 100} /></label>
          <label className="field"><span className="label">الباقة المجانية — عدد كورسات</span><input className="input" name="plan_free_courses" type="number" defaultValue={moneySetting("plan_free_courses")} /></label>
          <label className="field"><span className="label">الباقة المجانية — عدد طلاب</span><input className="input" name="plan_free_students" type="number" defaultValue={moneySetting("plan_free_students")} /></label>
          <label className="field"><span className="label">سعر الباقة المدفوعة (جنيه)</span><input className="input" name="plan_paid_price_cents" type="number" defaultValue={moneySetting("plan_paid_price_cents") / 100} /></label>
          <label className="field"><span className="label">سعر باقة الأكاديمية (جنيه)</span><input className="input" name="plan_academy_price_cents" type="number" defaultValue={moneySetting("plan_academy_price_cents") / 100} /></label>
          <SubmitButton className="btn btn-primary">احفظ الأرقام</SubmitButton>
        </form>
      </SectionCard>

      <SectionCard title={`التسوية والمستحقات · يوم الصرف ${ar(payoutDay())}`}>
        <form action={savePayoutDayAction} className="row gap-8" style={{ marginBottom: 14, flexWrap: "wrap" }}>
          <label className="field" style={{ maxWidth: 180 }}>
            <span className="label">يوم الصرف في الشهر</span>
            <input className="input" name="payout_day" type="number" min={1} max={28} defaultValue={payoutDay()} />
          </label>
          <SubmitButton className="btn btn-outline btn-sm">احفظ اليوم</SubmitButton>
        </form>
        <div className="stack gap-10">
          {settlement.map((t: any) => (
            <div key={t.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
              <div className="row between" style={{ flexWrap: "wrap" }}>
                <span className="small strong">{t.full_name}</span>
                <span className="xs muted">
                  محفظة: {Math.round(t.credit / 100)} ج · عليه للمنصة: {Math.round(t.owedToPlatform / 100)} ج · الصافي: {Math.round(t.net / 100)} ج
                </span>
              </div>
              <div className="xs muted">
                مبيعات مباشرة {Math.round(t.directGross / 100)} ج (عمولة مستحقة {Math.round(t.directDebt / 100)} ج) · مبيعات محفظة {Math.round(t.walletGross / 100)} ج (عمولة مخصومة {Math.round(t.walletCommission / 100)} ج) · اتصرف قبل كده {Math.round(t.paidNet / 100)} ج
              </div>
              <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                <form action={saveTeacherMoneyAction} className="row gap-8" style={{ flexWrap: "wrap" }}>
                  <input type="hidden" name="userId" value={t.id} />
                  <input className="input input-sm" name="commission_rate" type="number" step="0.5" defaultValue={t.rate} style={{ width: 84 }} title="نسبة العمولة ٪" />
                  <StyledSelect className="input input-sm" name="plan" defaultValue={t.plan} style={{ width: 120 }}>
                    <option value="free">مجاني</option>
                    <option value="paid">Pro</option>
                    <option value="academy">Premium</option>
                  </StyledSelect>
                  <SubmitButton className="btn btn-outline btn-sm">احفظ</SubmitButton>
                </form>
                <form action={payoutAction} className="row gap-8" style={{ flexWrap: "wrap" }}>
                  <input type="hidden" name="ownerId" value={t.id} />
                  <input className="input input-sm" name="deduction" type="number" placeholder="خصم" style={{ width: 90 }} title="خصم من المستحق للمنصة (جنيه)" />
                  <input className="input input-sm" name="method" placeholder="طريقة الدفع" style={{ width: 120 }} />
                  <input className="input input-sm" name="reference" placeholder="مرجع" style={{ width: 100 }} />
                  <SubmitButton className="btn btn-primary btn-sm">سجّل تحويل الصافي</SubmitButton>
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
