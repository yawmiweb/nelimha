import Link from "next/link";
import { Alert, PageHead } from "@/components/ui";
import { ExternalLink } from "@/components/icons";
import { CollapseGroup } from "@/components/CollapseGroup";
import { SubmitButton } from "@/components/SubmitButton";
import { ArabicNumberInput } from "@/components/ArabicNumberInput";
import { requireAdminArea } from "@/lib/access";
import { FEATURE_LABEL, FEATURES, adminPlanGroups, listPlanRequests, planLimitText } from "@/lib/plans";
import { ar, fmtDate, latinDigits, poundsText } from "@/lib/format";
import { COLOR_KEYS, COLOR_LABELS, ICON_KEYS, ICON_LABELS, PAYMENT_MODES, PAY_DETAIL_KEYS, payDetailsAll, unitsSummary, gbText, listStoragePlans, paymentMode, pendingStorageRequests, poolStats, providerLinks, teachersStorageOverview, unpaidTeacherCharges } from "@/lib/storage";
import { applyBasePriceAction, checkProviderNowAction, setProviderFallbackAction, decideStorageAction, deleteStoragePlanAction, savePaymentModeAction, savePoolAction, saveProviderLinksAction, saveStoragePlanAction, grantMessageCreditsAction, savePayDetailsAction, decidePlanRequestAction, movePlanAction, activatePlanAction } from "./actions";
import { PROVIDER_LABELS, basePriceRows, lastCheck, priceText, providerFallback } from "@/lib/provider-price";
import { creditsSummary } from "@/lib/credits";
import { all } from "@/lib/db";

function egp(cents: number) {
  const pounds = Math.round((cents ?? 0) / 100);
  return pounds === 0 ? "مجاني" : poundsText(pounds);
}

type SubsScreen = "billing" | "plans";

export async function SubsScreens({ sp, screen }: { sp: { saved?: string; error?: string; decided?: string }; screen: SubsScreen }) {
  await requireAdminArea(screen === "plans" ? "/app/admin/plans" : "/app/admin/subscriptions", ["admin"]);
  // الخطط كلها من مكان واحد: خطط المدرس، وخطط التشغيل والمميزات، كل واحدة بترتيبها.
  const planGroups = adminPlanGroups();
  const plans = planGroups.other;
  const requests = pendingStorageRequests();
  const teachers = teachersStorageOverview();
  const creditTeachers = all<{ id: string; full_name: string }>(
    `SELECT u.id, u.full_name FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher' ORDER BY u.full_name LIMIT 200`
  );
  const pool = poolStats();
  const links = providerLinks();
  const mode = paymentMode();
  const payRows = payDetailsAll();
  const planReqs = listPlanRequests("open");
  const baseRows = basePriceRows();
  const chargeRows = unpaidTeacherCharges();
  // لو المدرس مش عنده اشتراك مفعّل، اسم الخطة بيجي من بند الاستحقاق نفسه («اشتراك تخزين، تخزين أساسي»).
  const chargePlanName = (t: any): string | null => {
    const row = (chargesByTeacher.get(String(t.id)) ?? []).find((c: any) => String(c.kind ?? "") === "storage") ?? (chargesByTeacher.get(String(t.id)) ?? []).find((c: any) => /اشتراك تخزين/.test(String(c.title ?? "")));
    const title = String(row?.title ?? "");
    const part = title.split(/[،\u2014\u2013]/).pop()?.trim() ?? "";
    return part && part !== title ? part : null;
  };
  const chargesByTeacher = new Map<string, any[]>();
  for (const c of chargeRows) {
    const k = String(c.teacher_user_id);
    if (!chargesByTeacher.has(k)) chargesByTeacher.set(k, []);
    chargesByTeacher.get(k)!.push(c);
  }
  const noBase = baseRows.length > 0 && baseRows.every((b) => !(Number(b.base_price_cents ?? 0) > 0));
  const baseRowItems = baseRows.map((b) => (
    <div key={b.id} className="row between wrap gap-8 soft-panel" style={{ padding: "10px 12px" }}>
      <span className="small strong">{b.name_ar}</span>
      <span className="small">أساس التكلفة: {Number(b.base_price_cents ?? 0) > 0 ? egp(Number(b.base_price_cents)) : "لسه متحددش"}</span>
      <span className="xs muted">{b.base_updated_at ? `آخر تحديث ${fmtDate(b.base_updated_at)}` : "مفيش تاريخ"}</span>
      <form action={applyBasePriceAction} className="row gap-6" style={{ alignItems: "center" }}>
        <input type="hidden" name="planId" value={b.id} />
        <input className="input" name="base" placeholder="سعر الأساس (ج.م)" style={{ maxWidth: 180 }} defaultValue={Number(b.base_price_cents ?? 0) ? String(Number(b.base_price_cents) / 100) : ""} />
        <SubmitButton className="btn btn-outline">طبّق السعر</SubmitButton>
      </form>
    </div>
  ));
  // قاعدة الدولة بدأت 18 ديسمبر 2026 الساعة 8:55 م: أي قراءة "ok" قبل كده لمزوّد غير SMS اتقرت من غير شرط مصر، فمابنتعرضش.
  const COUNTRY_RULE_AT = "2026-12-18T18:55:00.000Z";
  const checks = (["whatsapp", "sms", "hosting"] as const).map((k) => {
    const raw = lastCheck(k);
    const legacy = !!raw && k !== "sms" && raw.status === "ok" && String(raw.read_at ?? "") < COUNTRY_RULE_AT;
    return { k, last: legacy ? null : raw, fb: providerFallback(k), url: links.find((l) => l.key === `provider_url_${k}`)?.url ?? "" };
  });

  return (
    <div className="page">
      {screen === "plans" ? (
        <PageHead
          title="الخطط والأسعار"
          sub="خطط المدرس وخطط التشغيل، أسعار البيع وتكلفتها، والطلبات اللي مستنية قرارك"
          actions={<Link href="/app/admin/subscriptions" className="btn btn-outline btn-sm">الاشتراكات والتحصيل</Link>}
        />
      ) : (
        <PageHead
          title="الاشتراكات والتحصيل"
          sub="رصيد المساحة، طريقة الدفع، بيانات التحصيل، ورصيد رسايل كل مدرس"
          actions={<Link href="/app/admin/plans" className="btn btn-outline btn-sm">الخطط والأسعار</Link>}
        />
      )}
      {sp.decided === "approve" ? <Alert tone="success">اتعتمد الطلب واتفعّل اشتراك التخزين للمدرس، ووصلته رسالة.</Alert> : null}
      {sp.decided === "reject" ? <Alert tone="warn">اترفض الطلب، والمدرس وصله السبب.</Alert> : null}
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      {screen === "billing" ? (
        <>
      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">رصيد مساحة المنصة</span>
        <div className="row between wrap gap-8" style={{ marginTop: 6 }}>
          <span className="small">المشتري {gbText(pool.totalBytes)} · المستخدم {gbText(pool.used)} · الفاضي {gbText(pool.free)}{pool.allocated > 0 ? ` · الموزّع على المدرسين ${gbText(pool.allocated)}` : ""}</span>
        </div>
        <form action={savePoolAction} className="stack gap-10" style={{ marginTop: 10 }}>
          <label className="field" style={{ maxWidth: 220 }}><span className="label">إجمالي المساحة المشتراة (جيجا)</span>
            <ArabicNumberInput name="poolGb" defaultValue={String(Math.round(pool.totalBytes / (1024 * 1024 * 1024)))} />
          </label>
          <SubmitButton className="btn btn-primary btn-block">حفظ الرصيد</SubmitButton>
          <a href="/app/admin/usage" className="btn btn-outline btn-block">استهلاك المساحة</a>
        </form>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">نمط الدفع</span>
          <span className="xs muted">صفحات وأماكن بس، منطق التحصيل لسه مش متبني</span>
        </div>
        <form action={savePaymentModeAction} className="stack gap-10" style={{ marginTop: 10 }}>
          <div className="form-grid kpi-grid">
            {PAYMENT_MODES.map((m) => (
              <label key={m.key} className="soft-panel" style={{ padding: "10px 12px", display: "block" }}>
                <span className="row gap-8" style={{ alignItems: "center" }}>
                  <input className="radio" type="radio" name="mode" value={m.key} defaultChecked={mode === m.key} />
                  <span className="strong small">{m.label}</span>
                </span>
                <span className="xs muted" style={{ display: "block", marginTop: 4 }}>{m.hint}</span>
              </label>
            ))}
          </div>
          <SubmitButton className="btn btn-primary btn-block">حفظ النمط</SubmitButton>
          <span className="xs muted" style={{ marginTop: 2 }}>أماكن الدفع</span>
          <a className="btn btn-outline btn-block" href="/app/student/payments">صفحة الدفع عند الطالب</a>
          <a className="btn btn-outline btn-block" href="/app/teacher/payments">وسائل دفع المدرس</a>
          <a className="btn btn-outline btn-block" href="/app/admin/money">حسابات المنصة</a>
        </form>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">بيانات تحصيل المنصة</span>
          <span className="xs muted">بتظهر للمدرس في صفحة المساحة</span>
        </div>
        <form action={savePayDetailsAction} className="stack gap-10" style={{ marginTop: 10 }}>
          <div className="form-grid kpi-grid">
            {PAY_DETAIL_KEYS.map((d) => (
              <label key={d.key} className="field">
                <span className="label">{d.label}</span>
                <input className="input" name={d.key} defaultValue={payRows.find((r) => r.key === d.key)?.value ?? ""} placeholder={d.hint} />
              </label>
            ))}
          </div>
          <SubmitButton className="btn btn-primary btn-block">حفظ بيانات التحصيل</SubmitButton>
          <span className="xs muted">أي خانة تسيبها فاضية مش هتظهر للمدرس.</span>
        </form>
      </div>

        </>
      ) : null}

      {screen === "plans" ? (
        <>
      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">طلبات خطط المدرسين</span>
          {planReqs.length > 0 ? <span className="badge">{ar(planReqs.length)}</span> : null}
        </div>
        {planReqs.length === 0 ? (
          <p className="small muted" style={{ marginTop: 8 }}>مفيش طلبات خطط مفتوحة.</p>
        ) : (
          <div className="stack gap-8" style={{ marginTop: 10 }}>
            {planReqs.map((r: any) => (
              <form key={r.id} action={decidePlanRequestAction} className="stack gap-8 soft-panel" style={{ padding: "10px 12px" }}>
                <input type="hidden" name="requestId" value={r.id} />
                <span className="small"><span className="strong">{r.full_name ?? "مدرس"}</span> · {r.plan_name ?? "خطة"} · {r.phone ?? ""}</span>
                <input className="input input-sm" name="note" placeholder="ملاحظة (اختياري)" />
                <span style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, width: "100%" }}>
                  <button className="btn btn-primary" type="submit" name="decision" value="approve">موافقة وتفعيل</button>
                  <button className="btn btn-outline" type="submit" name="decision" value="reject">رفض</button>
                </span>
              </form>
            ))}
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">طلبات مستنية</span>
        {requests.length === 0 ? <p className="small muted" style={{ marginTop: 8 }}>مفيش طلبات.</p> : (
          <div className="stack gap-8" style={{ marginTop: 10 }}>
            {requests.map((r: any) => (
              <form key={r.id} action={decideStorageAction} className="row between wrap gap-8 soft-panel" style={{ padding: "10px 12px" }}>
                <input type="hidden" name="requestId" value={r.id} />
                <span className="small"><span className="strong">{r.full_name}</span> · {r.plan_name} · {latinDigits(egp(r.amount_cents))} · {fmtDate(r.created_at)}</span>
                <input className="input input-sm" name="note" placeholder="ملاحظة (اختياري)" style={{ maxWidth: 220 }} />
                <span className="duo" style={{ width: "100%" }}>
                  <button className="btn btn-primary" name="decision" value="approve">اعتماد</button>
                  <button className="btn btn-outline" name="decision" value="reject">رفض</button>
                </span>
              </form>
            ))}
          </div>
        )}
      </div>

        </>
      ) : null}

      {screen === "billing" ? (
        <>
      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">رصيد رسايل المدرسين</span>
        <p className="xs muted" style={{ margin: "6px 0 10px" }}>كل رسالة واتساب بتتبعت فعلًا بتنقص واحد من الرصيد. لما يخلص، الإرسال بيقف لحد ما يتزود. الزيادة من هنا بتتسجل في سجل التدقيق.</p>
        {creditTeachers.length === 0 ? <p className="small muted">مفيش مدرسين لسه.</p> : (
          <CollapseGroup
            items={creditTeachers.map((t: any) => {
              const sum = creditsSummary(t.id, "whatsapp");
              return {
                id: String(t.id),
                title: String(t.full_name),
                note: `${sum ? `فاضل ${ar(sum.remaining)} من ${ar(sum.total)} رسالة` : "مفيش رصيد واتساب"}${sum?.expires_at ? ` · بينتهي ${fmtDate(sum.expires_at)}` : ""}${sum?.statusText ? ` · ${sum.statusText}` : ""}`,
                body: (
                  <form action={grantMessageCreditsAction} className="stack gap-10">
                    <input type="hidden" name="teacherUserId" value={t.id} />
                    <input className="input" name="units" type="number" min={1} max={100000} placeholder="عدد الرسايل" required />
                    <input className="input" name="days" type="number" min={1} max={365} placeholder="صلاحية بالأيام" />
                    <SubmitButton className="btn btn-primary btn-block">زود الرصيد</SubmitButton>
                  </form>
                ),
              };
            })}
          />
        )}
      </div>

              </>
      ) : null}

      {screen === "plans" ? (
        <>
<div className="card card-pad" id="teacher-plans" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">خطط المدرس</span>
          <span className="xs muted">دي اللي المدرس بيشترك فيها: الحدود والميزات والسعر</span>
        </div>
        <div className="stack gap-6" style={{ marginTop: 10 }}>
          {planGroups.teacher.length === 0 ? <p className="small muted">مفيش خطط مدرسين لسه.</p> : planGroups.teacher.map((p) => (
            <div key={p.id} className="soft-panel row-split" style={{ padding: "10px 12px" }}>
              <div style={{ minWidth: 0 }}>
                <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
                  <span className="strong">{p.name_ar}</span>
                  {Number(p.price_cents) === 0 ? null : <span className="badge">{egp(p.price_cents)}</span>}
                  {p.is_active ? null : <span className="badge">موقوفة</span>}
                </div>
                <div className="xs muted spec-line" style={{ marginTop: 4 }}>
                  <span className="nowrap">{planLimitText(p)}</span>
                  <span className="sep">·</span>
                  <span className="nowrap">{p.duration_days ? `${ar(p.duration_days)} يوم` : "بدون انتهاء"}</span>
                  {Object.entries(p.features ?? {}).filter(([, on]) => on).map(([k]) => (
                    <span key={k} className="nowrap"><span className="sep">·</span>{FEATURE_LABEL[k] ?? k}</span>
                  ))}
                </div>
              </div>
              <div className="row gap-6 wrap" style={{ alignItems: "center", justifyContent: "flex-end" }}>
                <Link href={`/app/admin/subscriptions/plans/${p.id}`} className="btn btn-outline btn-sm">تعديل</Link>
                <form action={movePlanAction}>
                  <input type="hidden" name="planId" value={p.id} />
                  <input type="hidden" name="dir" value="up" />
                  <SubmitButton className="btn btn-ghost btn-sm">أعلى</SubmitButton>
                </form>
                <form action={movePlanAction}>
                  <input type="hidden" name="planId" value={p.id} />
                  <input type="hidden" name="dir" value="down" />
                  <SubmitButton className="btn btn-ghost btn-sm">أسفل</SubmitButton>
                </form>
                {p.is_active ? (
                  Number(p.price_cents) === 0 ? null : (
                    <form action={deleteStoragePlanAction}>
                      <input type="hidden" name="planId" value={p.id} />
                      <SubmitButton className="btn btn-ghost btn-sm" confirm={`إيقاف خطة «${p.name_ar}»؟`}>إيقاف</SubmitButton>
                    </form>
                  )
                ) : (
                  <form action={activatePlanAction}>
                    <input type="hidden" name="planId" value={p.id} />
                    <SubmitButton className="btn btn-outline btn-sm">تشغيل</SubmitButton>
                  </form>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">خطط التشغيل والمميزات</span>
        <div className="stack gap-6" style={{ marginTop: 10 }}>
          {plans.length === 0 ? <p className="small muted">مفيش خطط لسه.</p> : plans.map((p) => (
            <div key={p.id} className="soft-panel row-split" style={{ padding: "10px 12px" }}>
              <div style={{ minWidth: 0 }}>
                <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
                  <span className="badge">{p.plan_kind === "feature" ? "ميزة إضافية" : "خطة تشغيل"}</span>
                  <span className="strong">{(p.name_ar ?? "")}</span>
                  {p.is_active ? null : <span className="badge">موقوفة</span>}
                </div>
                <div className="xs muted spec-line" style={{ marginTop: 4 }}>
                  {Number(p.storage_gb ?? 0) > 0 ? <span className="nowrap">{ar(Number(p.storage_gb ?? 0))} جيجا</span> : null}
                  {Number(p.months ?? 0) > 0 ? <><span className="sep">·</span><span className="nowrap">{ar(Number(p.months ?? 0))} شهر</span></> : null}
                  {p.domain_included ? <><span className="sep">·</span><span className="nowrap">أولوية الظهور في البحث</span></> : null}
                  {p.name_included ? <><span className="sep">·</span><span className="nowrap">اسم مستخدم وكلمات بحث</span></> : null}
                  {p.whatsapp_messages ? <><span className="sep">·</span><span className="nowrap">{ar(Number(p.whatsapp_messages ?? 0))} رسالة واتساب</span></> : null}
                  {unitsSummary(p as any) ? <><span className="sep">·</span><span className="nowrap">{unitsSummary(p as any)}</span></> : null}
                </div>
                <div className="xs muted spec-line">
                  <span className="nowrap">التكلفة {egp(p.cost_cents ?? 0)}</span>
                  <span className="sep">+</span>
                  <span className="nowrap">الهامش {egp(p.margin_cents ?? 0)}</span>
                  {Number(p.units_included ?? 0) > 0 ? (
                    <>
                      <span className="sep">+</span>
                      <span className="nowrap">{ar(Number(p.units_included))} وحدة × {egp((p.unit_cost_cents ?? 0) + (p.unit_margin_cents ?? 0))}</span>
                    </>
                  ) : null}
                  <span className="sep">=</span>
                  <span className="strong nowrap">سعر البيع {egp(p.price_cents ?? 0)}</span>
                </div>
              </div>
              <div className="row gap-6 wrap" style={{ alignItems: "center", justifyContent: "flex-end" }}>
                <span className="badge badge-brand">{egp(p.price_cents ?? 0)}</span>
                <Link href={`/app/admin/subscriptions/plans/${p.id}`} className="btn btn-outline btn-sm">تعديل</Link>
                <form action={movePlanAction}>
                  <input type="hidden" name="planId" value={p.id} />
                  <input type="hidden" name="dir" value="up" />
                  <SubmitButton className="btn btn-ghost btn-sm">أعلى</SubmitButton>
                </form>
                <form action={movePlanAction}>
                  <input type="hidden" name="planId" value={p.id} />
                  <input type="hidden" name="dir" value="down" />
                  <SubmitButton className="btn btn-ghost btn-sm">أسفل</SubmitButton>
                </form>
                {p.is_active ? null : (
                  <form action={activatePlanAction}>
                    <input type="hidden" name="planId" value={p.id} />
                    <SubmitButton className="btn btn-outline btn-sm">تشغيل</SubmitButton>
                  </form>
                )}
                <form action={deleteStoragePlanAction}>
                  <input type="hidden" name="planId" value={p.id} />
                  <SubmitButton className="btn btn-ghost btn-sm" confirm={`إيقاف خطة «${p.name_ar}»؟`}>إيقاف</SubmitButton>
                </form>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">إضافة باقة جديدة</span>
        <form action={saveStoragePlanAction} className="stack gap-14" style={{ marginTop: 10 }}>
          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>الباقة</div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
              <label className="field"><span className="label">النوع</span>
                <select className="input" name="kind" defaultValue="storage">
                  <option value="storage">خطة تشغيل (مساحة + مدة)</option>
                  <option value="feature">ميزة إضافية</option>
                  <option value="teacher">خطة مدرس</option>
                </select>
              </label>
              <label className="field"><span className="label">اسم الباقة</span><input className="input" name="name" required placeholder="مثال: تخزين أساسي" /></label>
              <label className="field"><span className="label">المدة (شهور)</span><ArabicNumberInput name="months" defaultValue="3" /></label>
              <label className="field"><span className="label">السعة (جيجا)</span><ArabicNumberInput name="gb" defaultValue="100" /></label>
            </div>
          </div>
          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>خطة مدرس (املا الخانة دي لو النوع «خطة مدرس»)</div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
              <label className="field"><span className="label">سعر البيع (ج.م)</span><ArabicNumberInput name="tprice" /></label>
              <label className="field"><span className="label">المدة (أيام)</span><ArabicNumberInput name="tdays" /></label>
              <label className="field"><span className="label">حد الكورسات</span><ArabicNumberInput name="tcourse" /></label>
              <label className="field"><span className="label">حد الطلاب</span><ArabicNumberInput name="tstudents" /></label>
            </div>
            <div className="row gap-12 wrap" style={{ marginTop: 8 }}>
              {FEATURES.map((f) => (
                <label key={f.key} className="row gap-8"><input className="checkbox" type="checkbox" name="features" value={f.key} /><span className="small">{f.label}</span></label>
              ))}
            </div>
            <p className="xs muted" style={{ marginTop: 6 }}>سيب الحد فاضي لو الخطة بلا حد.</p>
          </div>
          <div>
            <div className="xs muted" style={{ marginBottom: 6 }}>السعر والشكل</div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
              <label className="field"><span className="label">سعر التكلفة (ج.م)</span><ArabicNumberInput name="cost" /></label>
              <label className="field"><span className="label">هامش الربح (ج.م)</span><ArabicNumberInput name="margin" /></label>
              <label className="field"><span className="label">الأيقونة</span>
                <select className="input" name="iconKey" defaultValue="storage">
                  {ICON_KEYS.map((k) => <option key={k} value={k}>{ICON_LABELS[k]}</option>)}
                </select>
              </label>
              <label className="field"><span className="label">اللون</span>
                <select className="input" name="colorKey" defaultValue="primary">
                  {COLOR_KEYS.map((k) => <option key={k} value={k}>{COLOR_LABELS[k]}</option>)}
                </select>
              </label>
            </div>
          </div>
          <details>
            <summary className="small" style={{ cursor: "pointer" }}>مميزات إضافية (اختياري)، رسائل، أولوية بحث، اسم مستخدم</summary>
            <div className="stack gap-12" style={{ marginTop: 10 }}>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
                <label className="field"><span className="label">الميزة</span>
                  <select className="input" name="featureKey" defaultValue="">
                    <option value="">مفيش (باقة تشغيل)</option>
                    {FEATURES.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                </label>
                <label className="field"><span className="label">رسائل واتساب</span><ArabicNumberInput name="messages" /></label>
                <label className="field"><span className="label">تكلفة الرسالة (ج.م)</span><ArabicNumberInput name="unitCost" /></label>
                <label className="field"><span className="label">هامش الرسالة (ج.م)</span><ArabicNumberInput name="unitMargin" /></label>
                <label className="field"><span className="label">عدد الرسائل</span><ArabicNumberInput name="units" /></label>
              </div>
              <div className="row gap-12 wrap" style={{ alignItems: "center" }}>
                <label className="field" style={{ maxWidth: 180 }}><span className="label">صلاحية الرصيد (أيام)</span><ArabicNumberInput name="validityDays" /></label>
                <label className="row gap-8"><input className="checkbox" type="checkbox" name="domain" /><span className="small">أولوية الظهور في البحث</span></label>
                <label className="row gap-8"><input className="checkbox" type="checkbox" name="nameinc" /><span className="small">اسم مستخدم وكلمات بحث</span></label>
                <span className="xs muted">الحقول الفاضية معناها صفر، سيب اللي مش محتاجة فاضي</span>
              </div>
            </div>
          </details>
          <div className="row" style={{ justifyContent: "flex-start" }}><SubmitButton className="btn btn-primary">إضافة الباقة</SubmitButton></div>
        </form>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">لينكات المزودين</span>
          <span className="xs muted">للأدمن بس، بتفتح في تاب جديد</span>
        </div>
        <form action={saveProviderLinksAction} className="stack gap-10" style={{ marginTop: 10 }}>
          <div className="form-grid kpi-grid">
            {links.map((l) => (
              <label key={l.key} className="field">
                <span className="label">{l.label}</span>
                {l.url ? (
                  <>
                    <a className="btn btn-outline btn-sm" href={l.url} target="_blank" rel="noopener noreferrer">افتح صفحة {l.label} <ExternalLink size={14} aria-hidden /></a>
                    <details style={{ marginTop: 6 }}>
                      <summary className="xs muted" style={{ cursor: "pointer" }}>تغيير اللينك</summary>
                      <input className="input input-sm" name={l.key} defaultValue={l.url} dir="ltr" placeholder="حط لينك الصفحة هنا" aria-label={l.label} style={{ marginTop: 6 }} />
                    </details>
                  </>
                ) : (
                  <input className="input" name={l.key} dir="ltr" placeholder="حط لينك الصفحة هنا" aria-label={l.label} />
                )}
              </label>
            ))}
          </div>
          <SubmitButton className="btn btn-primary btn-block">حفظ اللينكات</SubmitButton>
        </form>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">أسعار المزودين (أساس التكلفة)</span>
          <span className="xs muted">مفيش أي تغيير تلقائي للسعر، التطبيق بزرارك</span>
        </div>
        <div className="stack gap-6" style={{ marginTop: 10 }}>
          {checks.map(({ k, last, fb, url }) => (
            <div key={k} className="provider-row">
              <span className="small strong">{PROVIDER_LABELS[k]}</span>
              <span className="small">
                {url
                  ? <a className="link-quiet" href={url} target="_blank" rel="noopener noreferrer">صفحة أسعار {PROVIDER_LABELS[k]} <ExternalLink size={14} aria-hidden /></a>
                  : <span className="xs muted">مفيش لينك محفوظ</span>}
              </span>
              <span className="small provider-status">
                {last ? (
                  <>
                    <span className="nowrap">آخر قراءة {fmtDate(last.read_at)}</span>
                    {priceText(last) ? <span className="nowrap">{priceText(last)}{k === "sms" ? " (لمصر)" : ""}</span> : null}
                    {Number(last.diff_cents ?? 0) !== 0 ? <span className="badge badge-warn nowrap">فرق {Math.abs(Number(last.diff_cents)) / 100} {last.currency === "USD" ? "دولار" : last.currency === "EUR" ? "يورو" : "ج.م"}</span> : null}
                    {last.status !== "ok" ? <span className="badge badge-warn nowrap">{last.status === "failed" ? "الفحص فشل" : last.status === "no_url" ? "مفيش لينك" : last.status === "currency_mismatch" ? "عملة مختلفة" : last.status === "country_unknown" ? "مسار غير معروف" : "مفيش سعر في الصفحة"}</span> : null}
                    {last.status !== "ok" && last.error ? <span className="xs muted">{last.error}</span> : null}
                    {fb.cents > 0 ? <span className="xs muted nowrap">سعر بديل {egp(fb.cents)}{fb.at ? ` · اتسجل ${fmtDate(fb.at)}` : ""}{fb.by ? " بواسطة الإدارة" : ""}</span> : null}
                  </>
                ) : <span className="xs muted">لسه مفيش فحص، مفيش قراءة محفوظة</span>}
              </span>
              <span className="provider-actions">
                <form action={checkProviderNowAction}>
                  <input type="hidden" name="provider" value={k} />
                  <SubmitButton className="btn btn-outline btn-sm">اقرأ السعر دلوقتي</SubmitButton>
                </form>
                <form action={setProviderFallbackAction} className="row gap-6" style={{ alignItems: "center" }}>
                  <input type="hidden" name="provider" value={k} />
                  <input className="input input-sm" name="fallback" placeholder="سعر بديل (ج.م)" />
                  <SubmitButton className="btn btn-outline btn-sm">احفظ البديل</SubmitButton>
                </form>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">سعر الأساس لكل خطة</span>
        {noBase ? (
          <p className="small muted" style={{ margin: "8px 0 0" }}>
            لسه مفيش سعر أساس متحدد لأي باقة، الباقات دي بتتسعّر من التكلفة اللي بتكتبها بنفسك.
          </p>
        ) : null}
        {noBase ? (
          <details style={{ marginTop: 8 }}>
            <summary className="small" style={{ cursor: "pointer" }}>تحديد سعر الأساس</summary>
            <div className="stack gap-6" style={{ marginTop: 8 }}>{baseRowItems}</div>
          </details>
        ) : (
          <div className="stack gap-6" style={{ marginTop: 10 }}>{baseRowItems}</div>
        )}
      </div>

        </>
      ) : null}

      {screen === "billing" ? (
        <>
      <div className="card card-pad">
        <span className="strong">المدرسين والمساحة والمستحقات</span>
        <div className="teacher-head" style={{ marginTop: 10, padding: "6px 12px" }}>
          <span className="xs muted">المدرس</span>
          <span className="xs muted">الخطة</span>
          <span className="xs muted">المساحة</span>
          <span className="xs muted">الحالة</span>
          <span className="xs muted">المستحق</span>
          <span className="xs muted">السبب</span>
        </div>
        <div className="stack gap-6" style={{ marginTop: 6 }}>
          {teachers.length === 0 ? <p className="small muted">مفيش مدرسين.</p> : teachers.map((t: any) => (
            <div key={t.id} className="teacher-row" style={{ padding: "10px 12px" }}>
              <span className="small strong" data-label="المدرس">{t.full_name}</span>
              <span className="small" data-label="الخطة">{(t.plan_name ?? t.pending_plan_name ?? chargePlanName(t) ?? "مفيش خطة")}</span>
              <span className="small nowrap" data-label="المساحة">
                {Number(t.used_bytes ?? 0) > 0 ? gbText(Number(t.used_bytes ?? 0)) : "مفيش ملفات"}
                {t.quota_bytes ? ` من ${gbText(Number(t.quota_bytes))}` : ""}
              </span>
              <span className="small status-cell" data-label="الحالة">
                {t.ends_at ? (
                  <><span className="strong">مفعّل</span><span className="xs muted">لحد {fmtDate(t.ends_at)}</span></>
                ) : (t.pending_plan_name || t.has_unpaid_storage) ? (
                  <><span className="strong">مستني الدفع</span><span className="xs muted">مش مفعّل لسه</span></>
                ) : "مفيش خطة"}
              </span>
              <span className="small money-cell" data-label="المستحق">{Number(t.due_cents ?? 0) > 0 ? egp(Number(t.due_cents)) : "مفيش"}</span>
              <span className="small reason-cell" data-label="السبب" style={{ alignItems: "flex-start" }}>
                {Number(t.due_cents ?? 0) > 0 ? (
                  (chargesByTeacher.get(String(t.id)) ?? []).map((c: any, i: number) => (
                    <span key={i} style={{ textAlign: "start" }}>
                      <span style={{ display: "block" }}>{String(c.title ?? "بند مستحق").replace(/[\u2014\u2013]/g, "،")}</span>
                      <span className="xs muted" style={{ display: "block" }}>{egp(Number(c.amount_cents ?? 0))} · من {c.due_at ? fmtDate(c.due_at) : "غير محدد"}</span>
                    </span>
                  ))
                ) : "مفيش"}
              </span>
            </div>
          ))}
        </div>
      </div>
        </>
      ) : null}

    </div>
  );
}