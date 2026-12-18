import { PageHead, Price } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { platformFinance } from "@/lib/finance";

export const metadata = { title: "أرباح المنصة | نِلِمّها" };

export default async function AdminFinance() {
  await requireRoles(["admin"], "/app/admin/finance");
  const f = platformFinance();

  return (
    <div className="page">
      <PageHead title="أرباح المنصة ومصروفاتها" sub="الإيراد من العمولات والاشتراكات، والتكلفة من الخطط والوحدات — كل بند بمصدره" />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
          <div className="soft-panel"><div className="xs muted">إيراد المنصة</div><div className="strong"><Price cents={f.revenue} /></div></div>
          <div className="soft-panel"><div className="xs muted">التكلفة</div><div className="strong"><Price cents={f.cost} /></div></div>
          <div className="soft-panel"><div className="xs muted">الربح</div><div className="strong"><Price cents={f.profit} /></div></div>
          <div className="soft-panel"><div className="xs muted">مستحق لسه ماتحصلش</div><div className="strong"><Price cents={f.unpaidTotal} /></div></div>
        </div>
        <p className="xs muted" style={{ marginTop: 8 }}>
          الربح = إيراد المنصة (عمولات + اشتراكات) − التكلفة (تكلفة الخطط + تكلفة وحدات الرسايل المستهلكة). المستحق اللي لسه ماتحصلش جزء من الإيراد ومش متحصل نقدًا.
        </p>
      </div>

      <div className="card card-pad">
        <span className="strong">تفصيل الإيراد والتكلفة</span>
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
    </div>
  );
}
