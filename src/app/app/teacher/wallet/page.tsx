import { PageHead, Price, SectionCard, Alert } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { pendingTopups, METHOD_KINDS, ownerStatement } from "@/lib/wallet";
import { saveTeacherMethodAction, deleteTeacherMethodAction, teacherApproveTopupAction, teacherRejectTopupAction, confirmPayoutAction } from "./actions";
import { StyledSelect } from "@/components/StyledSelect";
import { Copyable } from "@/components/Copyable";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "فلوسي | نِلِمّها" };

export default async function TeacherWallet() {
  const user = await requireTeacherArea("/app/teacher/wallet", ["teacher"]);
  const methods = all<any>(`SELECT * FROM wallet_methods WHERE owner_user_id = ? ORDER BY created_at`, user.id);
  const topups = pendingTopups({ kind: "teacher", ownerId: user.id });
  const led = ownerStatement(user.id);
  // صفحة فاضية = كارت واحد مفهوم، مش كروت فاضية ورا بعض
  const hasMoney = led.credit !== 0 || led.owedToPlatform !== 0;
  const hasAny = hasMoney || topups.length > 0 || led.payouts.length > 0 || led.rows.length > 0;
  const netNow = led.owedToTeacher - led.owedToPlatform;

  // أسماء الطلاب والكورسات لصفوف المبيعات: استعلام واحد بالمعرّفات اللي في الكشف.
  const saleIds = led.rows.map((r: any) => String(r.id));
  const saleInfo = saleIds.length
    ? all<any>(
      `SELECT s.id, u.full_name AS student_name, c.title AS course_title
         FROM sales s LEFT JOIN users u ON u.id = s.student_user_id LEFT JOIN courses c ON c.id = s.course_id
        WHERE s.id IN (${saleIds.map(() => "?").join(",")})`, ...saleIds)
    : [];
  const infoById = new Map(saleInfo.map((r: any) => [String(r.id), r]));

  // حركات واحدة: مبيعات + تحويلات من المنصة، الأحدث الأول.
  const moves = [
    ...led.rows.map((r: any) => ({ kind: "sale" as const, at: String(r.created_at), row: r })),
    ...led.payouts.map((p: any) => ({ kind: "payout" as const, at: String(p.created_at), row: p })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 12);

  return (
    <div className="page">
      <PageHead title="فلوسي" sub="اللي اتحصّل لك، اللي اتحوّل، والمستحق عليك، وكل حركة بتاريخها." />

      {!hasAny ? (
        <div className="card card-pad">
          <span className="strong">لسه مفيش حركة على محفظتك</span>
          <p className="small muted" style={{ marginTop: 6 }}>
            أول ما طالب يشحن محفظته عندك أو يشتري كورس من المحفظة، هتلاقي هنا المبيعات والمستحق للمنصة وصافي اللي بتستلمه.
          </p>
          <div className="row gap-8 wrap act-stack" style={{ marginTop: 10 }}>
            <a className="btn btn-primary" href="/app/teacher/finance">افتح أرباحي</a>
            <a className="btn btn-outline" href="/app/teacher/payments">طرق الدفع</a>
          </div>
        </div>
      ) : (
        <>
          <div className="money-card">
            <div className="money-hero">
              <div className="mh-main">
                <div className="mh-label">الصافي المستحق ليك</div>
                <div className="mh-value"><Price cents={Math.max(0, netNow)} /></div>
                <p className="mh-note">
                  {netNow >= 0 ? (
                    <>
                      مبيعاتك بعد عمولة المنصة (<Price cents={led.credit} />) ناقص اللي اتحوّل لك (<Price cents={led.paidNet} />)
                      {led.owedToPlatform > 0 ? <> وناقص المستحق للمنصة (<Price cents={led.owedToPlatform} />)</> : null}.
                    </>
                  ) : (
                    <>المستحق للمنصة (<Price cents={led.owedToPlatform} />) أكتر من صافي مبيعاتك بعد التحويلات، الفرق في السطور تحت.</>
                  )}
                </p>
              </div>
              <a className="btn btn-outline btn-sm" href="/app/teacher/finance">تفاصيل الأرباح</a>
            </div>
            <div className="money-lines">
              <div className="ml-row"><span className="ml-l">مبيعاتك بعد العمولة</span><span className="ml-dots" /><span className="ml-v"><Price cents={led.credit} /></span></div>
              <div className="ml-row"><span className="ml-l">اتحوّل لك</span><span className="ml-dots" /><span className="ml-v"><Price cents={led.paidNet} /></span></div>
              <div className="ml-row"><span className="ml-l">مستحق للمنصة</span><span className="ml-dots" /><span className="ml-v"><Price cents={led.owedToPlatform} /></span></div>
            </div>
          </div>
        </>
      )}

      {moves.length > 0 ? (
        <SectionCard title="آخر الحركات">
          <div className="table-wrap">
            <table className="table mov-table">
              <colgroup>
                <col style={{ width: 110 }} />
                <col />
                <col style={{ width: 130 }} />
                <col style={{ width: 175 }} />
                <col style={{ width: 140 }} />
              </colgroup>
              <thead>
                <tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>الحالة</th><th>إجراء</th></tr>
              </thead>
              <tbody>
                {moves.map((m) => {
                  if (m.kind === "sale") {
                    const info: any = infoById.get(String(m.row.id)) ?? {};
                    const isWallet = m.row.source === "wallet";
                    const status = isWallet
                      ? "مدفوع من المحفظة"
                      : m.row.commission_status === "settled" ? "العمولة اتخصمت" : "العمولة مستحقة";
                    return (
                      <tr key={`s-${m.row.id}`}>
                        <td className="small muted nowrap">{fmtDate(m.row.created_at)}</td>
                        <td>
                          <span className="small strong">{info.student_name ?? "طالب"}</span>
                          <span className="xs muted" style={{ display: "block" }}>{info.course_title ?? "كورس"}</span>
                        </td>
                        <td className="strong nowrap"><Price cents={Number(m.row.amount_cents)} /></td>
                        <td className="small muted">{status}</td>
                        <td />
                      </tr>
                    );
                  }
                  const p = m.row;
                  return (
                    <tr key={`p-${p.id}`}>
                      <td className="small muted nowrap">{fmtDate(p.created_at)}</td>
                      <td>
                        <span className="small strong">تحويل من المنصة</span>
                        <span className="xs muted" style={{ display: "block" }}>
                          {[p.method_label, p.reference].filter(Boolean).join(" · ") || "بدون تفاصيل"}
                        </span>
                      </td>
                      <td className="strong nowrap"><Price cents={Number(p.net_cents || p.amount_cents)} /></td>
                      <td className="small muted">{p.confirmed_at ? "تم التأكيد" : "بانتظار التأكيد"}</td>
                      <td>
                        {p.confirmed_at ? null : (
                          <form action={confirmPayoutAction}>
                            <input type="hidden" name="payoutId" value={p.id} />
                            <SubmitButton className="btn btn-outline btn-sm">أكّد الاستلام</SubmitButton>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}

      {topups.length > 0 ? (
        <SectionCard title="طلبات شحن الرصيد">
          <div className="stack gap-8" style={{ padding: "0 18px 16px" }}>
            {topups.map((t: any) => (
              <div key={t.id} className="pay-row">
                <div className="pay-main">
                  <span className="pay-top">
                    <span className="small strong">{t.student_name}</span>
                    <span className="pay-amount"><Price cents={Number(t.amount_cents)} /></span>
                  </span>
                  <span className="xs muted">{t.method_label} · {t.reference || "بدون مرجع"}</span>
                </div>
                <div className="pay-actions">
                  <form action={teacherApproveTopupAction}>
                    <input type="hidden" name="topupId" value={t.id} />
                    <SubmitButton className="btn btn-primary btn-sm">أكّد التحويل</SubmitButton>
                  </form>
                  <form action={teacherRejectTopupAction} className="row gap-8">
                    <input type="hidden" name="topupId" value={t.id} />
                    <input className="input input-sm" name="reason" placeholder="سبب الرفض" />
                    <SubmitButton className="btn btn-outline btn-sm">ارفض</SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      <SectionCard title="طرق استلامي">
        {methods.length === 0 ? <Alert tone="warn">أضف رقم فودافون كاش أو حساب إنستاباي، واللي تضيفه بس هو اللي بيظهر للطلاب.</Alert> : (
          <div className="stack gap-8" style={{ padding: "0 18px 16px" }}>
            {methods.map((m: any) => (
              <div key={m.id} className="pay-row">
                <div className="pay-main">
                  <span className="pay-top">
                    <span className="small strong">{m.label}</span>
                    <span className="xs"><Copyable value={m.account_value} /></span>
                  </span>
                </div>
                <div className="pay-actions">
                  <form action={deleteTeacherMethodAction}>
                    <input type="hidden" name="methodId" value={m.id} />
                    <SubmitButton className="btn btn-outline btn-sm">حذف</SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
        <form action={saveTeacherMethodAction} className="form-grid-2" style={{ padding: "0 18px 18px" }}>
          <label className="field"><span className="label">النوع</span>
            <StyledSelect className="input" name="kind" defaultValue="fawry">
              {METHOD_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </StyledSelect>
          </label>
          <label className="field"><span className="label">الاسم الظاهر</span><input className="input" name="label" placeholder="فوري، أ. محمود" required /></label>
          <label className="field"><span className="label">الرقم أو العنوان</span><input className="input" name="account_value" placeholder="010xxxxxxxx" /></label>
          <label className="field"><span className="label">تعليمات</span><input className="input" name="instructions" placeholder="حوّل وابعت المرجع" /></label>
          <SubmitButton className="btn btn-primary">أضف طريقة</SubmitButton>
        </form>
      </SectionCard>
    </div>
  );
}
