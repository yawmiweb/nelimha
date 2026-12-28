import { CreditCard } from "@/components/icons";
import { Alert, PageHead, StatusBadge, pl, Empty } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { addPaymentMethodAction, togglePaymentMethodAction } from "../actions";
import { StyledSelect } from "@/components/StyledSelect";
import { latinDigits } from "@/lib/format";
import { Copyable } from "@/components/Copyable";

const KINDS: [string, string][] = [
  ["instapay", "إنستاباي"], ["vodafone_cash", "فودافون كاش"], ["bank", "تحويل بنكي"],
  ["cash", "دفع نقدي"], ["link", "رابط دفع خارجي"], ["other", "أخرى"],
];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/payments", ["teacher", "academy"]);
  const methods = all<any>(`SELECT * FROM teacher_payment_methods WHERE teacher_user_id = ? ORDER BY created_at`, user.id);
  return (
    <div className="page">
      <PageHead title="طرق الدفع" sub="الطرق التي تظهر للطالب في صفحة الاشتراك، التحصيل يتم عليك مباشرة" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>الطرق الحالية</h3>{methods.length === 0 ? null : <span className="xs muted">{pl(methods.length, "طريقة واحدة", "طريقتان", "طرق")}</span>}</div>
          <div className="card-body stack gap-8">
            {methods.length === 0 ? <Empty icon={<CreditCard size={22} />} title="مفيش طرق دفع لسه" hint="زوّد طريقة دفع واحدة على الأقل عشان الطلاب يقدروا يشتروا منك." /> : methods.map((m) => (
              <div key={m.id} className="soft-panel row between gap-8 pm-row">
                <span>
                  <div className="small strong">{latinDigits(m.label)}</div>
                  <div className="xs muted pm-wrap">{latinDigits(m.instructions)}</div>
                  {m.account_value ? <div style={{ marginTop: 4 }}><Copyable value={m.account_value} /></div> : null}
                </span>
                <span className="row gap-6">
                  <StatusBadge value={m.is_active ? "active" : "closed"} text={m.is_active ? "شغّالة" : "موقوفة"} />
                  <form action={togglePaymentMethodAction}>
                    <input type="hidden" name="pmId" value={m.id} />
                    <SubmitButton className="btn btn-outline btn-sm">{m.is_active ? "إيقاف" : "تفعيل"}</SubmitButton>
                  </form>
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>إضافة طريقة دفع</h3>
          <form noValidate action={addPaymentMethodAction} className="form-grid-1" style={{ marginTop: 10 }}>
            <label className="field"><span className="label">النوع</span>
              <StyledSelect className="select" name="kind" defaultValue="instapay">{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</StyledSelect>
            </label>
            <label className="field"><span className="label">اسم صاحب الحساب</span><input className="input" name="label" required placeholder="مثال: أ. محمود الشريف، فودافون كاش" /></label>
            <label className="field"><span className="label">رقم الاستقبال</span><input className="input" name="account" placeholder="رقم المحفظة أو حساب إنستاباي أو رقم الحساب البنكي" /></label>
            <label className="field"><span className="label">تعليمات للطالب</span><textarea className="textarea" name="instructions" placeholder="كيف يحوّل وماذا يرفع" /></label>
            <SubmitButton className="btn btn-primary">أضف الطريقة</SubmitButton>
          </form>
          <p className="xs muted" style={{ marginTop: 8 }}>لا تُخزَّن بيانات بطاقات دفع. الطالب يرفع إثبات التحويل وتراجعه أنت.</p>
        </section>
      </div>
    </div>
  );
}
