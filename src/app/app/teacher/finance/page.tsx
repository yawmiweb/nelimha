import { PageHead } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { Price } from "@/components/ui";
import { ar, fmtDate } from "@/lib/format";
import { teacherFinance } from "@/lib/finance";
import { paymentMode } from "@/lib/storage";

export const metadata = { title: "أرباحي ومصروفاتي | نِلِمّها" };

export default async function TeacherFinance() {
  const user = await requireTeacherArea("/app/teacher/finance", ["teacher"]);
  const f = teacherFinance(user.id);
  const mode = paymentMode();
  // في وضع «الطالب يدفع للمنصة»: المنصة ماسكة فلوس المبيعات، فالمستحق بيتخصم منها.
  // في وضع «الطالب يدفع للمدرس مباشرة»: المدرس مستلم فلوسه بنفسه، فالمستحق عليه كامل.
  const platformHoldsMoney = mode !== "teacher";
  const cashDue = f.unpaid;
  const afterOffset = platformHoldsMoney ? cashDue - Math.max(0, f.revenue) : cashDue;

  const nothingYet = f.revenue === 0 && f.commission === 0 && f.expenses === 0 && f.orders.length === 0;

  return (
    <div className="page">
      <PageHead title="أرباحي ومصروفاتي" sub="كل رقم هنا من مبيعاتك واشتراكاتك، ومفيش رقم من غير تفسير" />

      {nothingYet ? (
        <div className="card card-pad">
          <span className="strong">لسه مفيش حسابات</span>
          <p className="small muted" style={{ marginTop: 6 }}>
            مفيش مبيعات ولا مصروفات على حسابك لحد الآن. أول ما طالب يشتري كورس من كورساتك، هتلاقي هنا الإيراد وعمولة المنصة وصافي اللي بتستلمه، كل رقم بمصدره.
          </p>
          <a className="btn btn-primary btn-sm" href="/app/teacher/courses" style={{ marginTop: 10 }}>روح لكورساتي</a>
        </div>
      ) : (
      <>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="money-tiles is-four">
          <div className="stat-tile static"><div className="st-label">إيراد المبيعات</div><div className="st-val"><Price cents={f.revenue} /></div></div>
          <div className="stat-tile static"><div className="st-label">عمولة المنصة</div><div className="st-val"><Price cents={f.commission} /></div></div>
          <div className="stat-tile static"><div className="st-label">اشتراكاتك وباقاتك</div><div className="st-val"><Price cents={f.expenses} /></div></div>
          <div className="stat-tile static"><div className="st-label">الصافي</div><div className="st-val"><Price cents={f.net} /></div></div>
        </div>
        {f.net < 0 ? (
          <div className="alert alert-warn" style={{ marginTop: 10 }}>
            الصافي بالسالب لأن اشتراكاتك وباقاتك أكبر من صافي مبيعاتك بعد العمولة. الفرق مستحق عليك للمنصة، وبيتخصم من أول تحويل مستحقات.
          </div>
        ) : null}
        <div className="stack gap-4" style={{ marginTop: 8 }}>
          <p className="xs muted" style={{ margin: 0 }}>
            الصافي = إيراد المبيعات − عمولة المنصة − اشتراكاتك وباقاتك.
          </p>
          <p className="xs muted" style={{ margin: 0 }}>
            المستحق للمنصة = عمولة <Price cents={f.commission} /> + اشتراكات وباقات <Price cents={f.expenses} /> = <Price cents={cashDue} />.
          </p>
          <p className="xs muted" style={{ margin: 0 }}>
            {platformHoldsMoney
              ? <>الطالب بيدفع للمنصة في الوضع الحالي، فالمنصة ماسكة <Price cents={f.revenue} /> من مبيعاتك، والمستحق بيتخصم منها، الصافي اللي تستلمه أو عليه: <Price cents={afterOffset} />.</>
              : <>الطالب بيدفع لك مباشرة، فلوسك معاك.</>}
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-head"><h3>من إيه وفين</h3></div>
        <div className="table-wrap">
          <table className="table fin-table">
            <colgroup><col /><col style={{ width: 150 }} /><col style={{ width: 320 }} /></colgroup>
            <thead><tr><th>البند</th><th>المبلغ</th><th>المصدر</th></tr></thead>
            <tbody>
              {f.lines.map((l) => (
                <tr key={l.label}>
                  <td className="strong">{l.label}</td>
                  <td className="strong nowrap"><Price cents={l.amount} /></td>
                  <td className="small muted">{l.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>مبيعاتك</h3></div>
        {f.orders.length === 0 ? <p className="small muted" style={{ padding: "0 18px 16px", margin: 0 }}>مفيش طلبات لسه.</p> : (
          <div className="table-wrap">
            <table className="table fin-table">
              <colgroup><col /><col style={{ width: 150 }} /><col style={{ width: 220 }} /></colgroup>
              <thead><tr><th>الكورس</th><th>المبلغ</th><th>الحالة</th></tr></thead>
              <tbody>
                {f.orders.map((o: any) => (
                  <tr key={o.id}>
                    <td className="strong">{o.course_title}</td>
                    <td className="strong nowrap"><Price cents={Number(o.amount_cents ?? 0)} /></td>
                    <td className="small muted">{o.status === "confirmed" ? "متأكد" : o.status === "proof_uploaded" ? "إثبات مرفوع" : o.status === "under_review" ? "قيد المراجعة" : "مستني دفع"} · {fmtDate(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {f.pendingCount > 0 ? <p className="xs muted" style={{ marginTop: 8 }}>{ar(f.pendingCount)} طلب لسه مش متأكد بمبلغ <Price cents={f.pendingAmount} />، مش داخل في الأرباح.</p> : null}
      </div>
      </>
      )}
    </div>
  );
}
