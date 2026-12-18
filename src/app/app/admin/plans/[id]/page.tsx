import Link from "next/link";
import { notFound } from "next/navigation";
import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { StyledSelect } from "@/components/StyledSelect";
import { requireRoles } from "@/lib/access";
import { FEATURES, getPlan, planPrice, seedPlans } from "@/lib/plans";
import { PLAN_COVERS } from "@/components/PlanCover";
import { poundsText } from "@/lib/format";
import { savePlanAction } from "../actions";

const MONTHS = [
  { v: "1", label: "شهر" },
  { v: "3", label: "3 شهور" },
  { v: "6", label: "6 شهور" },
  { v: "12", label: "سنة" },
  { v: "forever", label: "دايم" },
];

function monthsOf(days: number | null | undefined): string {
  if (!days) return "forever";
  const m = Math.round(Number(days) / 30);
  return String(m || 1);
}

export default async function AdminPlanEditPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireRoles(["admin"], `/app/admin/plans/${id}`);
  seedPlans();
  const plan = getPlan(id);
  if (!plan) notFound();
  const price = planPrice(plan);

  return (
    <div className="page">
      <PageHead title={`خطة ${plan.name_ar}`} sub="البيانات كلها جاهزة — عدّل اللي تحبه واحفظ، والتعديل بيسري على الطلب اللي بعده" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">{sp.saved}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="row gap-8 wrap" style={{ marginBottom: 14 }}>
        <Link className="btn btn-outline btn-sm" href="/app/admin/plans">رجوع للخطط</Link>
        <span className="badge">{price.hasDiscount ? `${poundsText(price.final)} بدل ${poundsText(price.base)}` : poundsText(price.base)}</span>
        <span className="badge">{plan.is_active ? "ظاهرة للطلاب" : "مخفية"}</span>
      </div>

      <section className="card card-pad">
        <form action={savePlanAction} className="stack gap-12">
          <input type="hidden" name="planId" value={plan.id} />
          <div className="grid-2">
            <label className="field"><span className="label">اسم الخطة</span>
              <input className="input" name="name" defaultValue={plan.name_ar} required />
            </label>
            <label className="field"><span className="label">السعر (ج.م)</span>
              <ArabicNumberInput name="price" defaultValue={String(Math.round(plan.price_cents / 100))} />
            </label>
            <label className="field"><span className="label">المدة</span>
              <StyledSelect className="select" name="months" defaultValue={monthsOf(plan.duration_days)}>
                {MONTHS.map((m) => <option key={m.v} value={m.v}>{m.label}</option>)}
              </StyledSelect>
            </label>
            <label className="field"><span className="label">خصم % (من 0 لـ 99)</span>
              <ArabicNumberInput name="discount" defaultValue={String(plan.discount_pct ?? 0)} />
              <span className="xs muted">{price.hasDiscount ? `السعر المعروض: ${poundsText(price.final)} بدل ${poundsText(price.base)}` : "مفيش خصم"}</span>
            </label>
            <label className="field"><span className="label">حد الكورسات (فاضي = بلا حد)</span>
              <ArabicNumberInput name="courses" defaultValue={plan.course_limit ?? ""} />
            </label>
            <label className="field"><span className="label">حد الطلاب (فاضي = بلا حد)</span>
              <ArabicNumberInput name="students" defaultValue={plan.student_limit ?? ""} />
            </label>
            <label className="field"><span className="label">مساحة التخزين (جيجا)</span>
              <ArabicNumberInput name="storage" defaultValue={(plan as any).storage_gb ?? ""} />
            </label>
            <label className="field"><span className="label">رسائل واتساب</span>
              <ArabicNumberInput name="waMessages" defaultValue={(plan as any).whatsapp_messages ?? ""} />
            </label>
            <label className="field"><span className="label">كوفر الخطة</span>
              <StyledSelect className="select" name="cover" defaultValue={plan.cover_key ?? "none"}>
                {PLAN_COVERS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </StyledSelect>
            </label>
            <label className="field"><span className="label">الحالة</span>
              <span className="row gap-8" style={{ alignItems: "center" }}>
                <input className="switch" type="checkbox" name="active" defaultChecked={Number(plan.is_active) === 1} />
                <span className="small muted">ظاهرة للطلاب — شيل العلامة تبقى مخفية</span>
              </span>
            </label>
          </div>

          <label className="field"><span className="label">شرح الخطة اللي بيظهر جواها</span>
            <textarea className="input" name="note" rows={4} defaultValue={plan.note ?? ""}
              placeholder="سطرين بيشرحوا الخطة للطالب والمدرس — ومنهم شرح أولوية الظهور في البحث." />
          </label>

          <div className="soft-panel stack gap-8">
            <label className="row gap-8" style={{ alignItems: "flex-start" }}>
              <input className="switch" type="checkbox" name="searchPriority" defaultChecked={Number((plan as any).domain_included ?? 0) === 1} />
              <span className="small"><span className="strong">أولوية الظهور في البحث</span><br />
                <span className="xs muted">لما تشغّلها، اسم المدرس بيطلع فوق نتايج البحث عن الكورسات والمدرسين، فالطالب اللي بيدوّر يلاقيه الأول.</span></span>
            </label>
          </div>

          <div className="stack gap-8">
            <span className="label">الميزات اللي بتفتحها الخطة</span>
            <div className="grid-2">
              {FEATURES.map((f) => (
                <label key={f.key} className="field">
                  <span className="row gap-8" style={{ alignItems: "center" }}>
                    <input className="switch" type="checkbox" name={`feat_${f.key}`} defaultChecked={plan.features?.[f.key] === true} />
                    <span className="small strong">{f.label}</span>
                  </span>
                  <span className="xs muted">{f.hint}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="row gap-8 wrap">
            <SubmitButton className="btn btn-primary btn-sm">حفظ التعديلات</SubmitButton>
            <Link className="btn btn-outline btn-sm" href="/app/admin/plans">إلغاء</Link>
            <span className="xs muted">التعديل بيتحفظ على نفس الخطة، وبيظهر للمدرس من أول طلب جديد.</span>
          </div>
        </form>
      </section>
    </div>
  );
}
