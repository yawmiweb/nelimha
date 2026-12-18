import { Empty, Money, PageHead, Price, SectionCard, Alert } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { pendingTopups, METHOD_KINDS, ownerStatement, teacherMoneySettings } from "@/lib/wallet";
import { saveTeacherMethodAction, deleteTeacherMethodAction, teacherApproveTopupAction, teacherRejectTopupAction, confirmPayoutAction } from "./actions";
import { StyledSelect } from "@/components/StyledSelect";
import { Copyable } from "@/components/Copyable";

export const metadata = { title: "فلوسي | نِلِمّها" };

export default async function TeacherWallet() {
  const user = await requireRoles(["teacher"], "/app/teacher/wallet");
  const methods = all<any>(`SELECT * FROM wallet_methods WHERE owner_user_id = ? ORDER BY created_at`, user.id);
  const topups = pendingTopups({ kind: "teacher", ownerId: user.id });
  const led = ownerStatement(user.id);
  const s = teacherMoneySettings(user.id);
  // صفحة فاضية = كارت واحد مفهوم، مش أربع كروت فاضية ورا بعض
  const hasMoney = led.credit !== 0 || led.owedToPlatform !== 0;
  const hasAny = hasMoney || topups.length > 0 || led.payouts.length > 0 || led.rows.length > 0;

  return (
    <div className="page">
      <PageHead title="فلوسي" sub="حركة محفظتك: مبيعات، تحويلات، والمستحق." />

      {hasMoney ? <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="small muted">
            «مستحق للمنصة» = العمولة والاشتراكات اللي عليك. «الصافي المستحق ليك» = اللي بيفضل بعدها. الحساب الكامل في صفحة «أرباحي».
          </span>
          <a className="btn btn-outline btn-sm" href="/app/teacher/finance">افتح أرباحي</a>
        </div>
      </div> : null}

      {!hasAny ? (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <span className="strong">لسه مفيش حركة على محفظتك</span>
          <p className="small muted" style={{ marginTop: 6 }}>
            أول ما طالب يشحن محفظته عندك أو تشتري كورس من خلال المحفظة، هتلاقي هنا مبيعات المحفظة والمستحق للمنصة وصافي اللي بتستلمه.
          </p>
          <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
            <a className="btn btn-primary btn-sm" href="/app/teacher/finance">افتح أرباحي</a>
            <a className="btn btn-outline btn-sm" href="/app/teacher/payments">طرق الدفع</a>
          </div>
        </div>
      ) : (
        <div className="grid-kpi" style={{ marginBottom: 14 }}>
          <div className="stat-tile"><div className="st-label">مبيعات المحفظة</div><div className="st-value"><Price cents={led.credit} /></div></div>
          <div className="stat-tile"><div className="st-label">مستحق للمنصة</div><div className="st-value"><Price cents={led.owedToPlatform} /></div></div>
          <div className="stat-tile"><div className="st-label">الصافي المستحق ليك</div><div className="st-value"><Price cents={Math.max(0, led.net)} /></div></div>
          <div className="stat-tile"><div className="st-label">الباقة</div><div className="st-value">{s.plan === "paid" ? "مدفوع" : s.plan === "academy" ? "فريق مدرس" : "مجاني"}</div></div>
        </div>
      )}

      {topups.length > 0 ? <SectionCard title="طلبات شحن طلابك">
        {topups.length === 0 ? <Empty title="مفيش طلبات مستنية" hint="لما طالب يشحن محفظته هتلاقي الطلب هنا." /> : (
          <div className="stack gap-8">
            {topups.map((t) => (
              <div key={t.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 8 }}>
                <div className="row between"><span className="small strong">{t.student_name}</span><Money cents={Number(t.amount_cents)} /></div>
                <div className="xs muted">{t.method_label} · {t.reference || "بدون مرجع"}</div>
                <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                  <form action={teacherApproveTopupAction}><input type="hidden" name="topupId" value={t.id} /><SubmitButton className="btn btn-primary btn-sm">أكّد التحويل</SubmitButton></form>
                  <form action={teacherRejectTopupAction} className="row gap-8">
                    <input type="hidden" name="topupId" value={t.id} />
                    <input className="input input-sm" name="reason" placeholder="سبب الرفض" />
                    <SubmitButton className="btn btn-outline btn-sm">ارفض</SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard> : null}

      <SectionCard title="طرق استلامي">
        {methods.length === 0 ? <Alert tone="warn">ضيف رقم فودافون كاش أو حساب إنستاباي، واللي تضيفه بس هو اللي بيظهر للطالب.</Alert> : (
          <div className="stack gap-8" style={{ marginBottom: 12 }}>
            {methods.map((m) => (
              <div key={m.id} className="row between soft-panel" style={{ padding: "8px 10px" }}>
                <span className="small"><strong>{m.label}</strong><span style={{ display: "block", marginTop: 2 }}><Copyable value={m.account_value} /></span></span>
                <form action={deleteTeacherMethodAction}><input type="hidden" name="methodId" value={m.id} /><SubmitButton className="btn btn-outline btn-sm">حذف</SubmitButton></form>
              </div>
            ))}
          </div>
        )}
        <form action={saveTeacherMethodAction} className="form-grid-2">
          <label className="field"><span className="label">النوع</span>
            <StyledSelect className="input" name="kind" defaultValue="fawry">
              {METHOD_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </StyledSelect>
          </label>
          <label className="field"><span className="label">الاسم الظاهر</span><input className="input" name="label" placeholder="فوري — أ. محمود" required /></label>
          <label className="field"><span className="label">الرقم أو العنوان</span><input className="input" name="account_value" placeholder="010xxxxxxxx" /></label>
          <label className="field"><span className="label">تعليمات</span><input className="input" name="instructions" placeholder="حوّل وابعت المرجع" /></label>
          <SubmitButton className="btn btn-primary">أضف طريقة</SubmitButton>
        </form>
      </SectionCard>

      {led.payouts.length > 0 ? <SectionCard title="تحويلات المنصة ليك">
        {led.payouts.length === 0 ? <Empty title="مفيش تحويلات لسه" hint="لما المنصة تحوّل مستحقاتك هتلاقيها هنا مع التفاصيل." /> : (
          <div className="stack gap-8">
            {led.payouts.map((p: any) => (
              <div key={p.id} className="soft-panel" style={{ padding: 12, display: "grid", gap: 6 }}>
                <div className="row between" style={{ flexWrap: "wrap" }}>
                  <span className="small strong"><Price cents={Number(p.net_cents || p.amount_cents)} /></span>
                  <span className="xs muted">{String(p.created_at).slice(0, 10)}{p.method_label ? ` · ${p.method_label}` : ""}{p.reference ? ` · ${p.reference}` : ""}</span>
                </div>
                {Number(p.deduction_cents || 0) > 0 ? (
                  <div className="xs muted row gap-4" style={{ flexWrap: "wrap" }}>
                    <span>الصافي بعد خصم</span><Price cents={Number(p.deduction_cents || 0)} /><span>مستحقة للمنصة</span>
                  </div>
                ) : null}
                {p.confirmed_at
                  ? <span className="pill ok">أكّدت الاستلام</span>
                  : <form action={confirmPayoutAction}><input type="hidden" name="payoutId" value={p.id} /><SubmitButton className="btn btn-outline btn-sm">أكّد إنك استلمت المبلغ</SubmitButton></form>}
              </div>
            ))}
          </div>
        )}
      </SectionCard> : null}

      {led.rows.length > 0 ? <SectionCard title="سجل مبيعات المحفظة">
        {led.rows.length === 0 ? <Empty title="مفيش مبيعات من المحفظة لسه" hint="المبيعات اللي بتتدفع من محفظة الطالب بتظهر هنا. مبيعات التحويل المباشر في صفحة «أرباحي»." /> : (
          <div className="stack gap-6">
            {led.rows.map((r, i) => (
              <div key={i} className="row between" style={{ padding: "8px 2px", borderBottom: "1px solid var(--line)" }}>
                <span className="small">{r.student_name}<span className="xs muted" style={{ display: "block" }}>{r.course_title} · {String(r.created_at).slice(0, 10)}</span></span>
                <Money cents={Math.abs(Number(r.amount_cents))} />
              </div>
            ))}
          </div>
        )}
      </SectionCard> : null}
    </div>
  );
}
