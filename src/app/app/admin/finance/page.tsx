import Link from "next/link";
import { Alert, PageHead, Price } from "@/components/ui";
import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate } from "@/lib/format";
import { addExpenseAction } from "./actions";
import { DateField } from "@/components/DateField";
import { requireAdminArea } from "@/lib/access";
import { platformFinance } from "@/lib/finance";

export const metadata = { title: "أرباح المنصة | نِلِمّها" };

export default async function AdminFinance({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireAdminArea("/app/admin/finance", ["admin"]);
  const f = platformFinance();

  return (
    <div className="page">
      <PageHead title="أرباح المنصة ومصروفاتها" sub="الإيراد من العمولات والاشتراكات، والتكلفة من الخطط والوحدات والفواتير — كل بند بمصدره" />
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
          <div className="soft-panel"><div className="xs muted">إيراد المنصة</div><div className="strong"><Price cents={f.revenue} /></div></div>
          <div className="soft-panel"><div className="xs muted">التكلفة</div><div className="strong"><Price cents={f.cost} /></div></div>
          <div className="soft-panel"><div className="xs muted">الربح</div><div className="strong"><Price cents={f.profit} /></div></div>
        </div>
        <p className="xs muted" style={{ marginTop: 8 }}>
          الربح = إيراد المنصة (عمولات + اشتراكات) − التكلفة (تكلفة الخطط + تكلفة وحدات الرسائل المستهلكة).
        </p>
        <div className="row between wrap gap-8" style={{ marginTop: 10 }}>
          <span className="small">مستحق لسه ماتحصلش: <span className="strong"><Price cents={f.unpaidTotal} /></span></span>
          <Link className="btn btn-outline btn-sm" href="/app/admin/dues">تابع المستحقات</Link>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">تسجيل مصروف فعلي</span>
        <p className="xs muted" style={{ marginTop: 6 }}>سجّل الفاتورة اللي دفعتها فعلاً (استضافة، رسائل، أي حاجة) بتاريخها — بتدخل في حساب الربح على طول.</p>
        <form action={addExpenseAction} className="stack gap-10" style={{ marginTop: 10 }}>
          <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
            <label className="field"><span className="label">اسم المصروف</span><input className="input" name="label" placeholder="مثال: استضافة ديسمبر" required /></label>
            <label className="field"><span className="label">المبلغ (ج.م)</span><ArabicNumberInput name="amount" placeholder="المبلغ بالجنيه" /></label>
            <div className="field"><span className="label">التاريخ</span><DateField name="spentAt" placeholder="اختار تاريخ المصروف" /></div>
            <label className="field"><span className="label">المزود</span>
              <select className="input" name="provider" defaultValue="">
                <option value="">—</option>
                <option value="hosting">الاستضافة</option>
                <option value="whatsapp">واتساب</option>
                <option value="sms">SMS</option>
              </select>
            </label>
          </div>
          <label className="field"><span className="label">رقم الفاتورة أو أي تفصيل (اختياري)</span><input className="input" name="note" placeholder="مثال: فاتورة 1234" /></label>
          <div className="row"><SubmitButton className="btn btn-primary">سجّل المصروف</SubmitButton></div>
        </form>
        {f.manualExpenses.length ? (
          <div className="stack gap-6" style={{ marginTop: 12 }}>
            {f.manualExpenses.map((e: any) => (
              <div key={e.id} className="row between wrap gap-8 soft-panel" style={{ padding: "8px 12px" }}>
                <span className="small strong">{e.label}</span>
                <span className="small nowrap"><Price cents={Number(e.amount_cents ?? 0)} /></span>
                <span className="xs muted">{fmtDate(e.spent_at)}{e.note ? ` · ${e.note}` : ""}</span>
              </div>
            ))}
          </div>
        ) : null}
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
