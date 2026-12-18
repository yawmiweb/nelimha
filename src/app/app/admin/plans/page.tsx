import Link from "next/link";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { StyledSelect } from "@/components/StyledSelect";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { listPlans, listPlanRequests, planHistory, seedPlans } from "@/lib/plans";
import { listKeywordRows } from "@/lib/search-visibility";
import { ar, countN, poundsText } from "@/lib/format";
import { grantPlanAction, rejectPlanRequestAction, removePlanAction, searchPriorityAction } from "./actions";

function egp(cents: number) {
  const pounds = Math.round(cents / 100);
  return pounds === 0 ? "مجاني" : poundsText(pounds);
}

const GRANT_DURATIONS = [
  { v: "30", label: "30 يوم" },
  { v: "90", label: "90 يوم" },
  { v: "180", label: "180 يوم" },
  { v: "365", label: "سنة" },
  { v: "forever", label: "دايم" },
];

/** ملخص حدود الخطة في سطر واحد — نفس الترتيب في كل صف. */
function limitsLine(p: any): string {
  const parts: string[] = [];
  parts.push(p.course_limit ? `${ar(p.course_limit)} كورس` : "كورسات بلا حد");
  parts.push(p.student_limit ? `${ar(p.student_limit)} طالب` : "طلاب بلا حد");
  parts.push(Number(p.storage_gb ?? 0) > 0 ? `${ar(p.storage_gb)} جيجا` : "تخزين حسب الحاجة");
  if (Number(p.whatsapp_messages ?? 0) > 0) parts.push(`${ar(p.whatsapp_messages)} رسالة واتساب`);
  if (Number(p.domain_included ?? 0) === 1) parts.push("أولوية ظهور في البحث");
  return parts.join(" · ");
}

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/plans");
  seedPlans();
  const plans = listPlans(true).filter((p: any) => p.plan_kind === "teacher");
  const requests = listPlanRequests("open");
  const priorityRows = listKeywordRows().filter((r: any) => r.status === "pending");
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
      <PageHead title="خطط المدرسين" sub="10 خطط جاهزة من قالب واحد — افتح أي خطة وعدّل اسمها وسعرها ومدتها وحدودها، وإظهارها أو إخفاءها" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">{sp.saved}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>الخطط</h3><span className="badge">{ar(plans.length)}</span></div>
        <div className="card-body stack gap-12">
          {plans.length === 0 ? <p className="small muted">مفيش خطط لسه.</p> : null}
          {[
            { title: "الخطة المجانية", rows: plans.filter((p: any) => Number(p.price_cents) === 0) },
            { title: "خطط شهرية", rows: plans.filter((p: any) => Number(p.price_cents) > 0 && Number(p.duration_days ?? 0) > 0 && Number(p.duration_days) < 360) },
            { title: "خطط سنوية", rows: plans.filter((p: any) => Number(p.price_cents) > 0 && Number(p.duration_days ?? 0) >= 360) },
            { title: "خطط بلا مدة", rows: plans.filter((p: any) => Number(p.price_cents) > 0 && !Number(p.duration_days ?? 0)) },
          ].filter((g) => g.rows.length > 0).map((g) => (
            <div key={g.title} className="stack gap-6">
              <span className="label">{g.title}</span>
              {g.rows.map((p: any) => (
            <div key={p.id} className="soft-panel">
              <div className="row wrap gap-10" style={{ alignItems: "center" }}>
                <div className="stack gap-2">
                  <span className="row gap-8 wrap">
                    <span className="strong">{p.name_ar}</span>
                    <span className="badge">{egp(p.price_cents)}{p.duration_days ? ` · ${ar(Math.round(p.duration_days / 30))} شهر` : " · دايم"}</span>
                    <span className={`badge ${p.is_active ? "badge-success" : ""}`}>{p.is_active ? "ظاهرة للطلاب" : "مخفية"}</span>
                  </span>
                  <span className="xs muted">{limitsLine(p)}</span>
                </div>
                <Link className="btn btn-outline btn-sm" href={`/app/admin/plans/${p.id}`}>تعديل</Link>
              </div>
            </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>طلبات الاشتراك</h3><span className="badge">{ar(requests.length)}</span></div>
        <div className="card-body stack gap-12">
          {requests.length === 0 ? <p className="small muted">مفيش طلبات مفتوحة دلوقتي.</p> : null}
          {requests.map((r) => (
            <div key={r.id} className="soft-panel stack gap-8">
              <div className="row between wrap gap-8">
                <span className="small strong">{r.full_name ?? "مدرس"} · {r.phone ?? ""}</span>
                <span className="xs muted">طلب: {r.plan_name ?? "خطة"}</span>
              </div>
              <div className="row gap-8 wrap">
                <form action={grantPlanAction} className="row gap-8 wrap" style={{ alignItems: "flex-end" }}>
                  <input type="hidden" name="teacherUserId" value={r.teacher_user_id} />
                  <input type="hidden" name="requestId" value={r.id} />
                  <label className="field"><span className="label">الخطة</span>
                    <StyledSelect className="select" name="planId" defaultValue={r.plan_id ?? plans[0]?.id}>
                      {plans.filter((p) => p.price_cents > 0).map((p) => <option key={p.id} value={p.id}>{p.name_ar} — {egp(p.price_cents)}</option>)}
                    </StyledSelect>
                  </label>
                  <label className="field"><span className="label">المدة</span>
                    <StyledSelect className="select" name="days" defaultValue="30">
                      {GRANT_DURATIONS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}
                    </StyledSelect>
                  </label>
                  <SubmitButton className="btn btn-primary btn-sm">فعّل الخطة</SubmitButton>
                </form>
                <form action={rejectPlanRequestAction}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <SubmitButton className="btn btn-outline btn-sm">رفض</SubmitButton>
                </form>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>طلبات أولوية الظهور في البحث</h3><span className="badge">{ar(priorityRows.length)}</span></div>
        <div className="card-body stack gap-12">
          {priorityRows.length === 0 ? <p className="small muted">مفيش طلبات مستنية.</p> : null}
          {priorityRows.map((r: any) => (
            <form key={r.teacher_user_id} action={searchPriorityAction} className="soft-panel stack gap-8">
              <input type="hidden" name="teacherId" value={r.teacher_user_id} />
              <span className="small strong">{r.full_name}</span>
              <div className="grid-2">
                <label className="field"><span className="label">اسم المستخدم (إنجليزي)</span>
                  <input className="input" name="username" defaultValue={r.username ?? ""} dir="ltr" placeholder="ahmed-math" />
                </label>
                <label className="field"><span className="label">كلمات البحث (عربي، مفصولة بفاصلة)</span>
                  <input className="input" name="keywords" defaultValue={r.keywords ?? ""} placeholder="محمود الشريف، تفاضل" />
                </label>
              </div>
              <div className="row gap-8 wrap">
                <button className="btn btn-primary btn-sm" type="submit" name="decision" value="active">اعتماد وتفعيل</button>
                <button className="btn btn-outline btn-sm" type="submit" name="decision" value="rejected">رفض</button>
              </div>
            </form>
          ))}
        </div>
      </section>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>منح خطة لمدرس</h3></div>
        <div className="card-body stack gap-12">
          <form action={grantPlanAction} className="grid-2">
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
            <label className="field"><span className="label">مدة المنحة (استثناء)</span>
              <StyledSelect className="select" name="days" defaultValue="">
                <option value="">مدة الخطة نفسها</option>
                {GRANT_DURATIONS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}
              </StyledSelect>
              <span className="xs muted">اختار مدة استثنائية بس لو عايز تختلف عن مدة الخطة.</span>
            </label>
            <div className="row" style={{ gridColumn: "1 / -1" }}>
              <SubmitButton className="btn btn-primary">امنح الخطة</SubmitButton>
            </div>
          </form>
          <form action={removePlanAction} className="row gap-8 wrap" style={{ alignItems: "flex-end" }}>
            <label className="field"><span className="label">أو شيل الخطة من مدرس</span>
              <StyledSelect className="select" name="teacherUserId" required>
                {teachers.filter((t) => t.plan_id).map((t) => <option key={t.id} value={t.id}>{t.full_name} — {planName(t.plan_id)}</option>)}
              </StyledSelect>
            </label>
            <SubmitButton className="btn btn-outline btn-sm">شيل الخطة</SubmitButton>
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
  );
}
