import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { Price } from "@/components/ui";
import { ar, fmtDate } from "@/lib/format";
import { teacherFinance } from "@/lib/finance";
import { paymentMode } from "@/lib/storage";

export const metadata = { title: "أرباحي ومصروفاتي | نِلِمّها" };

export default async function TeacherFinance() {
  const user = await requireRoles(["teacher"], "/app/teacher/finance");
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
      <PageHead title="أرباحي ومصروفاتي" sub="كل رقم هنا من مبيعاتك واشتراكاتك — ومفيش رقم من غير تفسير" />

      {nothingYet ? (
        <div className="card card-pad">
          <span className="strong">لسه مفيش حسابات</span>
          <p className="small muted" style={{ marginTop: 6 }}>
            مفيش مبيعات ولا مصروفات على حسابك لحد الآن. أول ما طالب يشتري كورس من كورساتك، هتلاقي هنا الإيراد وعمولة المنصة وصافي اللي بتستلمه — كل رقم بمصدره.
          </p>
          <a className="btn btn-primary btn-sm" href="/app/teacher/courses" style={{ marginTop: 10 }}>روح لكورساتي</a>
        </div>
      ) : (
      <>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
          <div className="soft-panel"><div className="xs muted">إيراد المبيعات</div><div className="strong"><Price cents={f.revenue} /></div></div>
          <div className="soft-panel"><div className="xs muted">عمولة المنصة</div><div className="strong"><Price cents={f.commission} /></div></div>
          <div className="soft-panel"><div className="xs muted">مصروفات الاشتراكات والباقات</div><div className="strong"><Price cents={f.expenses} /></div></div>
          <div className="soft-panel"><div className="xs muted">الصافي</div><div className="strong"><Price cents={f.net} /></div></div>
        </div>
        <div className="stack gap-4" style={{ marginTop: 8 }}>
          <p className="xs muted" style={{ margin: 0 }}>
            الصافي = إيراد المبيعات − عمولة المنصة − مصروفات الاشتراكات والباقات.
          </p>
          <p className="xs muted" style={{ margin: 0 }}>
            المستحق للمنصة = عمولة <Price cents={f.commission} /> + اشتراكات وباقات <Price cents={f.expenses} /> = <Price cents={cashDue} />.
          </p>
          <p className="xs muted" style={{ margin: 0 }}>
            {platformHoldsMoney
              ? <>الطالب بيدفع للمنصة في الوضع الحالي، فالمنصة ماسكة <Price cents={f.revenue} /> من مبيعاتك، والمستحق بيتخصم منها — الصافي اللي تستلمه أو عليه: <Price cents={afterOffset} />.</>
              : <>الطالب بيدفع لك مباشرة، ففلوس المبيعات معاك، والمستحق للمنصة <Price cents={cashDue} /> بتدفعه أنت.</>}
          </p>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">من إيه وفين</span>
        <div className="stack gap-6" style={{ marginTop: 10 }}>
          {f.lines.map((l) => (
            <div key={l.label} className="row between wrap gap-8 soft-panel" style={{ padding: "8px 12px" }}>
              <span className="small strong">{l.label}</span>
              <span className="small nowrap"><Price cents={l.amount} /></span>
              <span className="xs muted">{l.why}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad">
        <span className="strong">مبيعاتك</span>
        {f.orders.length === 0 ? <p className="small muted" style={{ marginTop: 8 }}>مفيش طلبات لسه.</p> : (
          <div className="stack gap-6" style={{ marginTop: 10 }}>
            {f.orders.map((o: any) => (
              <div key={o.id} className="row between wrap gap-8 soft-panel" style={{ padding: "8px 12px" }}>
                <span className="small strong">{o.course_title}</span>
                <span className="small nowrap"><Price cents={Number(o.amount_cents ?? 0)} /></span>
                <span className="xs muted">{o.status === "confirmed" ? "متأكد" : o.status === "proof_uploaded" ? "إثبات مرفوع" : o.status === "under_review" ? "قيد المراجعة" : "مستني دفع"} · {fmtDate(o.created_at)}</span>
              </div>
            ))}
          </div>
        )}
        {f.pendingCount > 0 ? <p className="xs muted" style={{ marginTop: 8 }}>{ar(f.pendingCount)} طلب لسه مش متأكد بمبلغ <Price cents={f.pendingAmount} /> — مش داخل في الأرباح.</p> : null}
      </div>
      </>
      )}
    </div>
  );
}
