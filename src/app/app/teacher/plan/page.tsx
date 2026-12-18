import { Alert, PageHead, Pct, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { FEATURES, FEATURE_LABEL, listPlans, planPrice, teacherPlan, seedPlans } from "@/lib/plans";
import { PlanCover } from "@/components/PlanCover";
import { ar, fmtDate } from "@/lib/format";
import { requestPlanAction } from "./actions";

// تاريخ الانتهاء بنفس صيغة باقي المنصة: «16 يناير 2027».
function dateAr(iso: string | null) {
  if (!iso) return null;
  const d = fmtDate(iso);
  return d === "—" ? null : d;
}

export default async function TeacherPlanPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher"], "/app/teacher/plan");
  seedPlans();
  const current = teacherPlan(user.id);
  const plans = listPlans().filter((p: any) => p.price_cents > 0 && p.plan_kind === "teacher");
  const openRequest = get<{ id: string; plan_id: string }>(
    `SELECT id, plan_id FROM plan_requests WHERE teacher_user_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT 1`, user.id
  );
  const currentFeatures = FEATURES.filter((f) => current.plan?.features?.[f.key] === true);
  const endsAt = dateAr(current.ends_at);

  return (
    <div className="page">
      <PageHead title="خطتي" sub="خطتك الحالية، اللي متضمّنة فيها، وامتى بتنتهي — والخطط اللي تقدر تطلبها" />
      {sp.sent ? <div style={{ marginBottom: 14 }}><Alert tone="success">طلبك وصل للإدارة. هنفعّل الخطة بعد المراجعة.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <section className="card card-pad stack gap-12" style={{ marginBottom: 18 }}>
        <div className="row between wrap">
          <div>
            <span className="xs muted">خطتك الحالية</span>
            <h2 style={{ fontSize: "1.15rem", margin: "4px 0" }}>{current.plan?.name_ar ?? "المجانية"}</h2>
            <span className="small muted">
              {current.source === "granted"
                ? (endsAt ? `سارية لحد ${endsAt}` : "سارية دايم")
                : current.source === "expired"
                  ? `انتهت في ${endsAt ?? "—"} ورجعت لحدود المجانية`
                  : "إنت على الخطة المجانية — مفيش اشتراك مدفوع شغال دلوقتي"}
            </span>
          </div>
          {(() => {
            const pr = planPrice({ price_cents: current.plan?.price_cents ?? 0, discount_pct: current.plan?.discount_pct ?? 0 });
            if (pr.hasDiscount) {
              return (
                <span className="plan-price">
                  <Price cents={pr.base * 100} className="plan-price-old" />
                  <Price cents={pr.final * 100} className="plan-price-now" />
                  <span className="plan-chip">خصم <Pct value={pr.pct} /></span>
                </span>
              );
            }
            if (pr.base === 0) return null;
            return <span className="badge"><Price cents={pr.base * 100} /></span>;
          })()}
        </div>
        {current.source === "expired" ? (
          <Alert tone="warn">كورساتك وطلابك زي ما هما ومش هيتشالوا. اللي فوق حدود المجانية بقى للقراءة بس — اطلب خطة عشان تكمل تضيف.</Alert>
        ) : null}
        <div className="grid-2">
          <div className="soft-panel stack gap-4">
            <span className="label">الحدود</span>
            <span className="small">الكورسات: {current.plan?.course_limit ? ar(current.plan.course_limit) : "بلا حد"}</span>
            <span className="small">الطلاب: {current.plan?.student_limit ? ar(current.plan.student_limit) : "بلا حد"}</span>
            <span className="small">التخزين: {Number((current.plan as any)?.storage_gb ?? 0) > 0 ? `${ar(Number((current.plan as any)?.storage_gb))} جيجا` : "حسب الباقة"}</span>
          </div>
          <div className="soft-panel stack gap-4">
            <span className="label">الميزات المفتوحة</span>
            {currentFeatures.length === 0 ? <span className="small muted">مفيش ميزات إضافية في خطتك.</span> : null}
            {currentFeatures.map((f) => <span key={f.key} className="small">· {f.label}</span>)}
          </div>
        </div>
      </section>

      <h3 style={{ fontSize: "1rem", marginBottom: 10 }}>خطط تانية</h3>
      <p className="small muted" style={{ marginBottom: 12 }}>اختار الخطة اللي تناسبك وابعت طلب — الإدارة هي اللي بتفعّلها، ومفيش دفع أونلاين.</p>
      <div className="plan-grid-3 plan-grid-compact">
        {[...plans].sort((a, b) => a.price_cents - b.price_cents).map((p, idx) => {
          const isCurrent = current.plan?.id === p.id && current.source === "granted";
          const price = planPrice(p);
          return (
            <section key={p.id} className="plan-card">
              <PlanCover coverKey={p.cover_key} label={p.name_ar} tone={idx} height={64} />
              <div className="plan-body">
                <div className="plan-price">
                  {price.hasDiscount ? (
                    <>
                      <Price cents={price.base * 100} className="plan-price-old" />
                      <Price cents={price.final * 100} className="plan-price-now" />
                      <span className="plan-chip">خصم <Pct value={price.pct} /></span>
                    </>
                  ) : (
                    <span className="plan-price-now">{price.base === 0 ? "مجانية" : <Price cents={price.base * 100} />}</span>
                  )}
                </div>
                <div className="plan-rows">
                  <div className="plan-row"><span>الكورسات</span><span className="strong">{p.course_limit ? ar(p.course_limit) : "بلا حد"}</span></div>
                  <div className="plan-row"><span>الطلاب</span><span className="strong">{p.student_limit ? ar(p.student_limit) : "بلا حد"}</span></div>
                  <div className="plan-row"><span>التخزين</span><span className="strong">{Number((p as any).storage_gb ?? 0) > 0 ? `${ar(Number((p as any).storage_gb))} جيجا` : "حسب الباقة"}</span></div>
                  <div className="plan-row"><span>المدة</span><span className="strong">{p.duration_days ? (Number(p.duration_days) % 30 === 0 ? `${ar(Number(p.duration_days) / 30)} شهر` : `${ar(p.duration_days)} يوم`) : "دايم"}</span></div>
                  <div className="plan-row"><span>رسائل واتساب</span><span className="strong">{Number((p as any).whatsapp_messages ?? 0) > 0 ? `${ar(Number((p as any).whatsapp_messages))} رسالة` : "مفيش"}</span></div>
                </div>
                <div className="plan-feats">
                  {FEATURES.filter((f) => p.features[f.key]).map((f) => <span key={f.key}>· {FEATURE_LABEL[f.key]}</span>)}
                  {Number((p as any).domain_included ?? 0) === 1 ? <span>· أولوية ظهور في البحث</span> : null}
                  {FEATURES.every((f) => !p.features[f.key]) && Number((p as any).domain_included ?? 0) !== 1 ? <span className="xs muted">مفيش ميزات إضافية</span> : null}
                </div>
                <div className="plan-actions">
                  {isCurrent ? (
                    <span className="plan-chip">خطتك الحالية</span>
                  ) : openRequest ? (
                    <span className="xs muted">عندك طلب مفتوح للإدارة.</span>
                  ) : (
                    <form action={requestPlanAction}>
                      <input type="hidden" name="planId" value={p.id} />
                      <SubmitButton className="btn btn-primary btn-sm btn-block">اطلب الاشتراك</SubmitButton>
                    </form>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
