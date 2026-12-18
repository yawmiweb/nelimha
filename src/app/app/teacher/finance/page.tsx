import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { Price } from "@/components/ui";
import { ar, fmtDate } from "@/lib/format";
import { teacherFinance } from "@/lib/finance";

export const metadata = { title: "أرباحي ومصروفاتي | نِلِمّها" };

export default async function TeacherFinance() {
  const user = await requireRoles(["teacher"], "/app/teacher/finance");
  const f = teacherFinance(user.id);

  return (
    <div className="page">
      <PageHead title="أرباحي ومصروفاتي" sub="كل رقم هنا من مبيعاتك واشتراكاتك — ومفيش رقم من غير تفسير" />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
          <div className="soft-panel"><div className="xs muted">إيراد المبيعات</div><div className="strong"><Price cents={f.revenue} /></div></div>
          <div className="soft-panel"><div className="xs muted">عمولة المنصة</div><div className="strong"><Price cents={f.commission} /></div></div>
          <div className="soft-panel"><div className="xs muted">مصروفات الاشتراكات</div><div className="strong"><Price cents={f.expenses} /></div></div>
          <div className="soft-panel"><div className="xs muted">الصافي</div><div className="strong"><Price cents={f.net} /></div></div>
        </div>
        <p className="xs muted" style={{ marginTop: 8 }}>
          الصافي = إيراد المبيعات − عمولة المنصة − مصروفات الاشتراكات والباقات. المستحق عليك للمنصة دلوقتي: <Price cents={f.unpaid} />.
        </p>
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
    </div>
  );
}
