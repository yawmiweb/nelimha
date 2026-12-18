import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { requireRoles } from "@/lib/access";
import { ar, poundsText } from "@/lib/format";
import { storagePlanById } from "@/lib/storage";
import { saveStoragePlanAction, deleteStoragePlanAction } from "../../actions";

function egp(cents: number) {
  const pounds = Math.round((cents ?? 0) / 100);
  return pounds === 0 ? "مجاني" : poundsText(pounds);
}

export default async function EditStoragePlan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/subscriptions");
  const p = storagePlanById(id);
  if (!p) notFound();
  const pounds = (cents: number | null | undefined) => String(Math.round(Number(cents ?? 0) / 100));
  // حقول الرسائل بتظهر بس لو الباقة فيها رسائل فعلًا — باقة التخزين مالهاش دعوة بيها.
  const hasMessages = Number(p.units_included ?? 0) > 0 || Number(p.whatsapp_messages ?? 0) > 0 || ["whatsapp", "sms"].includes(String(p.feature_key ?? ""));

  return (
    <div className="page">
      <PageHead
        title={`تعديل: ${(p.name_ar ?? "")}`}
        sub="الاسم والمدة والسعة والسعر والإظهار — كل حاجة من هنا"
        actions={<Link href="/app/admin/subscriptions" className="btn btn-outline btn-sm">رجوع للباقات</Link>}
      />
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="card card-pad">
        <form action={saveStoragePlanAction} className="stack gap-14">
          <input type="hidden" name="planId" value={p.id} />
          <input type="hidden" name="editMode" value="1" />
          <input type="hidden" name="kind" value={p.plan_kind === "feature" ? "feature" : "storage"} />
          <input type="hidden" name="featureKey" value={p.feature_key ?? ""} />
          <input type="hidden" name="iconKey" value={p.icon_key ?? ""} />
          <input type="hidden" name="colorKey" value={p.color_key ?? ""} />

          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>الباقة</div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
              <label className="field"><span className="label">اسم الباقة</span><input className="input" name="name" required defaultValue={p.name_ar ?? ""} /></label>
              <label className="field"><span className="label">المدة (شهور)</span><ArabicNumberInput name="months" defaultValue={String(p.months ?? 0)} /></label>
              <label className="field"><span className="label">السعة (جيجا)</span><ArabicNumberInput name="gb" defaultValue={String(p.storage_gb ?? 0)} /></label>
            </div>
          </div>

          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>السعر</div>
            <div className="form-grid" style={{ gridTemplateColumns: hasMessages ? "repeat(4, minmax(0,1fr))" : "repeat(2, minmax(0,1fr))" }}>
              <label className="field"><span className="label">سعر التكلفة (ج.م)</span><ArabicNumberInput name="cost" defaultValue={pounds(p.cost_cents)} /></label>
              <label className="field"><span className="label">هامش الربح (ج.م)</span><ArabicNumberInput name="margin" defaultValue={pounds(p.margin_cents)} /></label>
              {hasMessages ? <label className="field"><span className="label">عدد الرسائل</span><ArabicNumberInput name="units" defaultValue={String(p.units_included ?? 0)} /></label> : <input type="hidden" name="units" value={String(p.units_included ?? 0)} />}
              {hasMessages ? <label className="field"><span className="label">رسائل واتساب</span><ArabicNumberInput name="messages" defaultValue={String(p.whatsapp_messages ?? 0)} /></label> : <input type="hidden" name="messages" value={String(p.whatsapp_messages ?? 0)} />}
            </div>
            {hasMessages ? (
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))", marginTop: 10 }}>
                <label className="field"><span className="label">تكلفة الرسالة (ج.م)</span><ArabicNumberInput name="unitCost" defaultValue={pounds(p.unit_cost_cents)} /></label>
                <label className="field"><span className="label">هامش الرسالة (ج.م)</span><ArabicNumberInput name="unitMargin" defaultValue={pounds(p.unit_margin_cents)} /></label>
                <label className="field"><span className="label">صلاحية الرصيد (أيام)</span><ArabicNumberInput name="validityDays" defaultValue={String(p.validity_days ?? 0)} /></label>
                <div className="field"><span className="label">سعر البيع الحالي</span><span className="small strong" style={{ minHeight: "var(--ctl-md)", display: "flex", alignItems: "center" }}>{egp(Number(p.price_cents ?? 0))}</span></div>
              </div>
            ) : (
              <div className="row gap-8 wrap" style={{ marginTop: 10, alignItems: "center" }}>
                <input type="hidden" name="unitCost" value={pounds(p.unit_cost_cents)} />
                <input type="hidden" name="unitMargin" value={pounds(p.unit_margin_cents)} />
                <input type="hidden" name="validityDays" value={String(p.validity_days ?? 0)} />
                <span className="small">سعر البيع الحالي: <span className="strong">{egp(Number(p.price_cents ?? 0))}</span></span>
              </div>
            )}
          </div>

          <div className="row gap-16 wrap" style={{ alignItems: "center" }}>
            <label className="row gap-8"><input className="checkbox" type="checkbox" name="domain" defaultChecked={Number(p.domain_included ?? 0) === 1} /><span className="small">أولوية الظهور في البحث</span></label>
            <label className="row gap-8"><input className="checkbox" type="checkbox" name="nameinc" defaultChecked={Number(p.name_included ?? 0) === 1} /><span className="small">اسم مستخدم وكلمات بحث</span></label>
            <label className="row gap-8"><input className="switch" type="checkbox" name="active" defaultChecked={Number(p.is_active ?? 1) === 1} /><span className="small">ظاهرة للمدرسين والطلاب</span></label>
          </div>

          <div className="row gap-8 wrap" style={{ justifyContent: "flex-start" }}>
            <SubmitButton className="btn btn-primary">حفظ التعديلات</SubmitButton>
            <Link href="/app/admin/subscriptions" className="btn btn-outline">إلغاء</Link>
          </div>
        </form>
      </div>

      <div className="card card-pad" style={{ marginTop: 14 }}>
        <span className="strong">إيقاف الباقة</span>
        <p className="small muted" style={{ margin: "6px 0 10px" }}>الإيقاف بيخفيها من عند المدرسين والطلاب، ومابيمسحش حد مشترك فيها. تقدر ترجّعها من السويتش فوق.</p>
        <form action={deleteStoragePlanAction}>
          <input type="hidden" name="planId" value={p.id} />
          <SubmitButton className="btn btn-outline btn-sm" confirm={`توقف باقة «${p.name_ar}»؟`}>إيقاف الباقة</SubmitButton>
        </form>
      </div>
    </div>
  );
}
