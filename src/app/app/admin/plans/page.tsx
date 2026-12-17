import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { StyledSelect } from "@/components/StyledSelect";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { FEATURES, listPlans, listPlanRequests, planHistory, planPrice, seedPlans } from "@/lib/plans";
import { PLAN_COVERS } from "@/components/PlanCover";
import { ar, countN } from "@/lib/format";
import { deletePlanAction, grantPlanAction, rejectPlanRequestAction, removePlanAction, savePlanAction } from "./actions";

function egp(cents: number) {
  const pounds = Math.round(cents / 100);
  return pounds === 0 ? "مجانية" : `${ar(pounds)} جنيه`;
}

const DURATIONS = [
  { v: "30", label: "٣٠ يوم" },
  { v: "90", label: "٩٠ يوم" },
  { v: "180", label: "١٨٠ يوم" },
  { v: "365", label: "سنة" },
  { v: "forever", label: "دايم" },
];

function planForm(plan?: { id: string; name_ar: string; price_cents: number; duration_days: number | null; course_limit: number | null; student_limit: number | null; is_active: number; discount_pct: number; cover_key: string | null; features: Record<string, boolean> }) {
  return (
    <form action={savePlanAction} className="stack gap-12">
      {plan ? <input type="hidden" name="planId" value={plan.id} /> : null}
      <div className="grid-2">
        <label className="field"><span className="label">اسم الخطة</span><input className="input" name="name" defaultValue={plan?.name_ar ?? ""} required placeholder="مثال: برو" /></label>
        <label className="field"><span className="label">السعر (جنيه)</span><input className="input" name="price" inputMode="numeric" defaultValue={plan ? String(Math.round(plan.price_cents / 100)) : "0"} /></label>
        <label className="field"><span className="label">المدة (أيام — سيبها فاضية لدايم)</span><input className="input" name="days" inputMode="numeric" defaultValue={plan?.duration_days ?? ""} placeholder="٣٠" /></label>
        <label className="field"><span className="label">حد الكورسات (فاضي = بلا حد)</span><input className="input" name="courses" inputMode="numeric" defaultValue={plan?.course_limit ?? ""} /></label>
        <label className="field"><span className="label">حد الطلاب (فاضي = بلا حد)</span><input className="input" name="students" inputMode="numeric" defaultValue={plan?.student_limit ?? ""} /></label>
        <label className="field"><span className="label">الخصم (٪ — من ٠ لـ ٩٩)</span>
          <input className="input" name="discount" inputMode="numeric" defaultValue={String(plan?.discount_pct ?? 0)} />
          <span className="xs muted">{plan ? (() => { const pr = planPrice(plan); return pr.hasDiscount ? `السعر المعروض: ${pr.final} جنيه بدل ${pr.base} جنيه` : "مفيش خصم"; })() : "السعر بيتحسب من النسبة، مش بيتكتب."}</span>
        </label>
        <label className="field"><span className="label">كوفر الخطة</span>
          <StyledSelect className="select" name="cover" defaultValue={plan?.cover_key ?? "none"}>
            {PLAN_COVERS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </StyledSelect>
        </label>
        <label className="field"><span className="label">ظاهرة للمدرسين</span>
          <span className="row gap-8" style={{ alignItems: "center" }}>
            <input type="checkbox" name="active" defaultChecked={(plan?.is_active ?? 1) === 1} /> <span className="small muted">تظهر في «خطتي»</span>
          </span>
        </label>
      </div>
      <div className="soft-panel stack gap-8">
        <span className="label">الميزات اللي بتفتحها الخطة</span>
        <div className="grid-2">
          {FEATURES.map((f) => (
            <label key={f.key} className="row gap-8" style={{ alignItems: "flex-start" }}>
              <input type="checkbox" name={`feat_${f.key}`} defaultChecked={plan?.features?.[f.key] === true} />
              <span className="small"><span className="strong">{f.label}</span><br /><span className="xs muted">{f.hint}</span></span>
            </label>
          ))}
        </div>
      </div>
      <div className="row gap-8">
        <SubmitButton className="btn btn-primary btn-sm">{plan ? "حفظ التعديلات" : "إنشاء الخطة"}</SubmitButton>
      </div>
    </form>
  );
}

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/plans");
  seedPlans();
  const plans = listPlans(true);
  const requests = listPlanRequests("open");
  const teachers = all<any>(
    `SELECT u.id, u.full_name, u.phone,
            (SELECT s.plan_id FROM teacher_subscriptions s WHERE s.teacher_user_id = u.id AND s.status = 'active' ORDER BY s.created_at DESC LIMIT 1) AS plan_id,
            (SELECT s.ends_at FROM teacher_subscriptions s WHERE s.teacher_user_id = u.id AND s.status = 'active' ORDER BY s.created_at DESC LIMIT 1) AS ends_at
     FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher'
     WHERE u.is_demo = 0 OR u.is_demo = 1
     ORDER BY u.full_name LIMIT 60`
  );
  const planName = (pid: string | null) => plans.find((p) => p.id === pid)?.name_ar ?? "المجانية";

  return (
    <div className="page">
      <PageHead title="خطط المدرسين" sub="الخطط والميزات والحدود والأسعار — كلها بيانات، وأي تعديل بيسري على الطلب اللي بعده" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">{sp.saved}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>طلبات الاشتراك</h3><span className="badge">{ar(requests.length)}</span></div>
        <div className="card-body stack gap-12">
          {requests.length === 0 ? <p className="small muted">مفيش طلبات مفتوحة دلوقتي.</p> : null}
          {requests.map((r) => (
            <div key={r.id} className="soft-panel stack gap-8">
              <div className="row between">
                <span className="small strong">{r.full_name ?? "مدرس"} · {r.phone ?? ""}</span>
                <span className="xs muted">طلب: {r.plan_name ?? "خطة"}</span>
              </div>
              <div className="row gap-8 wrap">
                <form action={grantPlanAction} className="row gap-8" style={{ alignItems: "flex-end" }}>
                  <input type="hidden" name="teacherUserId" value={r.teacher_user_id} />
                  <input type="hidden" name="requestId" value={r.id} />
                  <label className="field"><span className="label">الخطة</span>
                    <StyledSelect className="select" name="planId" defaultValue={r.plan_id ?? plans[0]?.id}>
                      {plans.filter((p) => p.price_cents > 0).map((p) => <option key={p.id} value={p.id}>{p.name_ar} — {egp(p.price_cents)}</option>)}
                    </StyledSelect>
                  </label>
                  <label className="field"><span className="label">المدة</span>
                    <StyledSelect className="select" name="days" defaultValue="30">
                      {DURATIONS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}
                    </StyledSelect>
                  </label>
                  <SubmitButton className="btn btn-primary btn-sm">فعّل الخطة</SubmitButton>
                </form>
                <form action={rejectPlanRequestAction}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <SubmitButton className="btn btn-ghost btn-sm">رفض</SubmitButton>
                </form>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack gap-16">
          {plans.map((p) => (
            <section key={p.id} className="card card-pad stack gap-12">
              <div className="row between">
                <h3 style={{ fontSize: "1rem" }}>{p.name_ar}</h3>
                <span className="badge">{egp(p.price_cents)}{p.duration_days ? ` · ${ar(p.duration_days)} يوم` : " · دايم"}</span>
              </div>
              {planForm(p)}
              <form action={deletePlanAction}>
                <input type="hidden" name="planId" value={p.id} />
                <SubmitButton className="btn btn-ghost btn-sm">مسح الخطة</SubmitButton>
              </form>
            </section>
          ))}
        </div>

        <div className="stack gap-16">
          <section className="card card-pad stack gap-12">
            <h3 style={{ fontSize: "1rem" }}>خطة جديدة</h3>
            {planForm()}
          </section>

          <section className="card">
            <div className="card-head"><h3>منح خطة لمدرس</h3></div>
            <div className="card-body stack gap-12">
              <form action={grantPlanAction} className="stack gap-8">
                <label className="field"><span className="label">المدرس</span>
                  <StyledSelect className="select" name="teacherUserId" required>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name} — {planName(t.plan_id)}{t.ends_at ? ` (لحد ${String(t.ends_at).slice(0, 10)})` : ""}</option>)}
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">الخطة</span>
                  <StyledSelect className="select" name="planId" required>
                    {plans.map((p) => <option key={p.id} value={p.id}>{p.name_ar} — {egp(p.price_cents)}</option>)}
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">المدة</span>
                  <StyledSelect className="select" name="days" defaultValue="30">
                    {DURATIONS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}
                  </StyledSelect>
                </label>
                <SubmitButton className="btn btn-primary btn-sm">امنح الخطة</SubmitButton>
              </form>
              <form action={removePlanAction} className="stack gap-8">
                <label className="field"><span className="label">أو شيل الخطة من مدرس</span>
                  <StyledSelect className="select" name="teacherUserId" required>
                    {teachers.filter((t) => t.plan_id).map((t) => <option key={t.id} value={t.id}>{t.full_name} — {planName(t.plan_id)}</option>)}
                  </StyledSelect>
                </label>
                <SubmitButton className="btn btn-ghost btn-sm">شيل الخطة</SubmitButton>
              </form>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>آخر ما اتمنح</h3></div>
            <div className="card-body stack gap-8">
              {teachers.filter((t) => t.plan_id).slice(0, 8).map((t) => (
                <div key={t.id} className="row between small">
                  <span>{t.full_name}</span>
                  <span className="xs muted">{planName(t.plan_id)}{t.ends_at ? ` · لحد ${String(t.ends_at).slice(0, 10)}` : " · دايم"} · {countN(planHistory(t.id).length, "element")}</span>
                </div>
              ))}
              {teachers.filter((t) => t.plan_id).length === 0 ? <p className="small muted">مفيش مدرس على خطة مدفوعة دلوقتي.</p> : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
