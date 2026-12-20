import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { requireAdminArea } from "@/lib/access";
import { FEATURES, getPlan, planLimitText } from "@/lib/plans";
import { COLOR_KEYS, COLOR_LABELS, ICON_KEYS, ICON_LABELS } from "@/lib/storage";
import { ar, poundsText } from "@/lib/format";
import { savePlanEditAction } from "../../actions";

/** تعديل خطة من شاشتها: الاسم والسعر والحدود والميزات والإيقاف. */
export default async function EditPlan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireAdminArea(`/app/admin/subscriptions/plans/${id}`, ["admin"]);
  const plan = getPlan(id) as any;
  if (!plan) notFound();
  const isTeacher = String(plan.plan_kind) === "teacher";
  const egp = (cents: number) => (Math.round(Number(cents ?? 0) / 100) === 0 ? "مجاني" : poundsText(Math.round(Number(cents ?? 0) / 100)));
  const val = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(Number(n)));
  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <PageHead
        title={`تعديل خطة ${plan.name_ar}`}
        sub={isTeacher ? `خطة مدرس · ${planLimitText(plan)}` : plan.plan_kind === "feature" ? "ميزة إضافية" : "خطة تشغيل"}
        actions={<Link href="/app/admin/subscriptions" className="btn btn-outline btn-sm">رجوع للخطط</Link>}
      />
      {sp.saved ? <Alert tone="success">اتحفظت.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}
      <form action={savePlanEditAction} className="card card-pad stack gap-14">
        <input type="hidden" name="planId" value={plan.id} />
        <div>
          <div className="xs muted" style={{ marginBottom: 6 }}>البيانات الأساسية</div>
          <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <label className="field"><span className="label">اسم الخطة</span><input className="input" name="name" defaultValue={plan.name_ar ?? ""} required /></label>
            <label className="field"><span className="label">الأيقونة</span>
              <select className="input" name="iconKey" defaultValue={plan.icon_key ?? "storage"}>
                {ICON_KEYS.map((k) => <option key={k} value={k}>{ICON_LABELS[k]}</option>)}
              </select>
            </label>
            <label className="field"><span className="label">اللون</span>
              <select className="input" name="colorKey" defaultValue={plan.color_key ?? "primary"}>
                {COLOR_KEYS.map((k) => <option key={k} value={k}>{COLOR_LABELS[k]}</option>)}
              </select>
            </label>
            <label className="row gap-8" style={{ alignSelf: "end", paddingBottom: 8 }}>
              <input className="checkbox" type="checkbox" name="active" defaultChecked={Number(plan.is_active) === 1} />
              <span className="small">الخطة ظاهرة ومتاحة</span>
            </label>
          </div>
        </div>

        {isTeacher ? (
          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>السعر والحدود</div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
              <label className="field"><span className="label">سعر البيع (ج.م)</span><ArabicNumberInput name="price" defaultValue={val(Math.round(Number(plan.price_cents ?? 0) / 100))} /></label>
              <label className="field"><span className="label">المدة (أيام)</span><ArabicNumberInput name="days" defaultValue={val(plan.duration_days)} /></label>
              <label className="field"><span className="label">حد الكورسات</span><ArabicNumberInput name="courseLimit" defaultValue={val(plan.course_limit)} /></label>
              <label className="field"><span className="label">حد الطلاب</span><ArabicNumberInput name="studentLimit" defaultValue={val(plan.student_limit)} /></label>
            </div>
            <p className="xs muted" style={{ marginTop: 6 }}>سيب الحد فاضي لو الخطة بلا حد. المدة فاضية معناها الخطة دايمة.</p>
          </div>
        ) : (
          <div className="stack gap-12">
            <div>
              <div className="xs muted" style={{ marginBottom: 6 }}>السعر (بيتحسب من التكلفة والهامش)</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                <label className="field"><span className="label">التكلفة (ج.م)</span><ArabicNumberInput name="cost" defaultValue={val(Math.round(Number(plan.cost_cents ?? 0) / 100))} /></label>
                <label className="field"><span className="label">الهامش (ج.م)</span><ArabicNumberInput name="margin" defaultValue={val(Math.round(Number(plan.margin_cents ?? 0) / 100))} /></label>
                <label className="field"><span className="label">عدد الوحدات</span><ArabicNumberInput name="units" defaultValue={val(plan.units_included)} /></label>
                <label className="field"><span className="label">تكلفة الوحدة (ج.م)</span><ArabicNumberInput name="unitCost" defaultValue={val(Math.round(Number(plan.unit_cost_cents ?? 0) / 100))} /></label>
                <label className="field"><span className="label">هامش الوحدة (ج.م)</span><ArabicNumberInput name="unitMargin" defaultValue={val(Math.round(Number(plan.unit_margin_cents ?? 0) / 100))} /></label>
              </div>
              <p className="xs muted" style={{ marginTop: 6 }}>سعر البيع الحالي {egp(plan.price_cents)}، وبيتحسب تاني بعد الحفظ من نفس الأرقام دي.</p>
            </div>
            <div>
              <div className="xs muted" style={{ marginBottom: 6 }}>المحتوى</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                <label className="field"><span className="label">المدة (شهور)</span><ArabicNumberInput name="months" defaultValue={val(plan.months)} /></label>
                <label className="field"><span className="label">السعة (جيجا)</span><ArabicNumberInput name="gb" defaultValue={val(plan.storage_gb)} /></label>
                <label className="field"><span className="label">رسائل واتساب</span><ArabicNumberInput name="messages" defaultValue={val(plan.whatsapp_messages)} /></label>
                <label className="field"><span className="label">صلاحية الرصيد (أيام)</span><ArabicNumberInput name="validityDays" defaultValue={val(plan.validity_days)} /></label>
                <label className="field"><span className="label">الميزة المرتبطة</span>
                  <select className="input" name="featureKey" defaultValue={plan.feature_key ?? ""}>
                    <option value="">مفيش</option>
                    {FEATURES.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                    {/* مفتاح قديم مش في القايمة الشغالة: بيفضل معروض ومختار لحد ما يتغيّر، مش بيتشال بالسكوت. */}
                    {plan.feature_key && !FEATURES.some((f) => f.key === plan.feature_key) ? (
                      <option value={plan.feature_key}>ميزة قديمة ({plan.feature_key})</option>
                    ) : null}
                  </select>
                </label>
              </div>
              <div className="row gap-12 wrap" style={{ marginTop: 8 }}>
                <label className="row gap-8"><input className="checkbox" type="checkbox" name="domain" defaultChecked={Number(plan.domain_included) === 1} /><span className="small">أولوية الظهور في البحث</span></label>
                <label className="row gap-8"><input className="checkbox" type="checkbox" name="nameinc" defaultChecked={Number(plan.name_included) === 1} /><span className="small">اسم مستخدم وكلمات بحث</span></label>
              </div>
            </div>
          </div>
        )}

        {isTeacher ? (
          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>ميزات الخطة</div>
            <div className="stack gap-8">
              {FEATURES.map((f) => (
                <label key={f.key} className="row gap-8">
                  <input className="checkbox" type="checkbox" name="features" value={f.key} defaultChecked={Boolean(plan.features?.[f.key])} />
                  <span className="small strong">{f.label}</span>
                  <span className="xs muted">{f.hint}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        <div className="row gap-8" style={{ justifyContent: "flex-start" }}>
          <SubmitButton className="btn btn-primary">حفظ التعديل</SubmitButton>
          <Link href="/app/admin/subscriptions" className="btn btn-ghost">إلغاء</Link>
        </div>
      </form>
    </div>
  );
}
