import { Alert, PageHead, Pct } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { ar, fmtDate, poundsText } from "@/lib/format";
import { FEATURE_HINTS, FEATURE_LABELS, currentStorage, freeAllowance, gbText, listStoragePlans, storagePercent, teacherDues, unitsSummary, usageByCourse } from "@/lib/storage";
import { requestSearchPriorityAction, requestStorageAction } from "./actions";
import { teacherKeywords } from "@/lib/search-visibility";
import { teacherPlan } from "@/lib/plans";
import { CHANNEL_LABELS, creditsSummary } from "@/lib/credits";

function egp(cents: number) {
  const pounds = Math.round((cents ?? 0) / 100);
  return pounds === 0 ? "مجاني" : poundsText(pounds);
}

export default async function TeacherStorage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher"], "/app/teacher/storage");
  // أولوية الظهور ميزة داخل خطة الاشتراك — مش متاحة لأي مدرس لوحده.
  const prioInPlan = Number((teacherPlan(user.id).plan as any)?.domain_included ?? 0) === 1;
  const plans = listStoragePlans();
  const current = currentStorage(user.id);
  const dues = teacherDues(user.id);
  const usage = usageByCourse(user.id);
  const usedNow = usage.reduce((a: number, u: any) => a + Number(u.bytes ?? 0), 0);
  const freeBytes = freeAllowance().gb * 1024 * 1024 * 1024;
  const search = teacherKeywords(user.id);
  const credits = (["whatsapp", "sms"] as const).map((ch) => ({ ch, sum: creditsSummary(user.id, ch) }));
  const extraBytes = current ? Math.max(0, Number(current.used_bytes ?? 0) - usedNow) : 0;
  const pct = current ? storagePercent(current.quota_bytes, usedNow) : 0;

  return (
    <div className="page">
      <PageHead title="مساحة التخزين" sub="خطة المساحة بتاعتك — كل الأسعار والمدد بتحددها الإدارة · التحقق من الطلب خلال 24 ساعة" />
      {sp.saved ? <Alert tone="success">طلبك اتبعت، وهيظهر هنا أول ما الإدارة تعتمده.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
          <span className="strong">اشتراكك الحالي</span>
          {current ? <span className="badge badge-success">{(current.plan_name ?? "خطة مخصصة").replace(/رسايل/g, "رسائل")}</span> : <span className="badge">مفيش اشتراك</span>}
          {current?.ends_at ? <span className="xs muted">بينتهي {fmtDate(current.ends_at)}</span> : null}
        </div>
        {current ? (
          <>
            <div className="form-grid" style={{ marginTop: 12, gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
              <div className="soft-panel"><div className="xs muted">المستخدم</div><div className="strong">{gbText(usedNow)}</div></div>
              <div className="soft-panel"><div className="xs muted">المتاح</div><div className="strong">{gbText(current.quota_bytes)}</div></div>
              <div className="soft-panel"><div className="xs muted">الباقة</div><div className="strong">{(current.plan_name ?? "خطة مخصصة").replace(/رسايل/g, "رسائل")}</div></div>
            </div>
            {extraBytes > 0 ? (
              <div className="xs muted" style={{ marginTop: 8 }}>منها {gbText(extraBytes)} ملفات مش جوه كورس (رفع مباشر على حسابك) — والباقي موزّع على الكورسات تحت.</div>
            ) : null}
            <div className={`meter${pct >= 90 ? " is-high" : ""}`} style={{ marginTop: 8 }}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="xs muted" style={{ marginTop: 6 }}><Pct value={pct} /> مستخدم</div>
          </>
        ) : (
          <>
            <div className="form-grid" style={{ marginTop: 12, gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
              <div className="soft-panel"><div className="xs muted">المستخدم</div><div className="strong">{gbText(usedNow)}</div></div>
              <div className="soft-panel"><div className="xs muted">المتاح (مجاني)</div><div className="strong">{gbText(freeBytes)}</div></div>
              <div className="soft-panel"><div className="xs muted">الاشتراك</div><div className="strong">مفيش</div></div>
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>اللي فاضل من مساحتك المجانية بيقل مع كل رفع. لما تخلص، اختار خطة من تحت وابعت الطلب.</p>
          </>
        )}
        {Number(dues?.due ?? 0) > 0 ? (
          <div className="stack gap-4" style={{ marginTop: 8 }}>
            <p className="small" style={{ margin: 0 }}>مستحق للمنصة: <span className="strong">{egp(Number(dues.due))}</span></p>
            {dues.items.map((c: any) => (
              <p key={c.id} className="xs muted" style={{ margin: 0 }}>
                — {c.title} · {egp(Number(c.amount_cents))} · مستحق من {fmtDate(c.due_at ?? c.created_at)}
              </p>
            ))}
          </div>
        ) : (
          <p className="small muted" style={{ marginTop: 8 }}>مفيش مستحقات عليك للمنصة.</p>
        )}
      </div>

      {usage.length ? (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <span className="strong">توزيع المساحة على كورساتك</span>
          <div className="stack gap-6" style={{ marginTop: 8 }}>
            {usage.map((u: any) => (
              <div key={u.id} className="row between wrap gap-8 soft-panel" style={{ padding: "8px 12px" }}>
                <span className="small">{u.title}</span>
                <span className="xs muted">{Number(u.bytes ?? 0) > 0 ? gbText(Number(u.bytes ?? 0)) : "مفيش ملفات"}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="row between wrap gap-8" style={{ marginBottom: 6 }}><span className="strong">خطط التشغيل</span></div>
      <div className="grid-2" style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        {plans.length === 0 ? (
          <div className="card card-pad"><p className="small muted">الإدارة لسه ماضافتش خطط تخزين.</p></div>
        ) : plans.filter((p) => p.plan_kind === "storage").map((p) => (
          <div key={p.id} className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
            <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
              <span className="row gap-8" style={{ alignItems: "center" }}>
                {p.cover_key ? (
                  <img src={`/api/files/${p.cover_key}`} alt={`غلاف ${(p.name_ar ?? "").replace(/رسايل/g, "رسائل")}`} style={{ width: "var(--ctl-md)", height: "var(--ctl-md)", borderRadius: 10, objectFit: "cover", flex: "0 0 auto" }} />
                ) : null}
                <span className="strong">{(p.name_ar ?? "").replace(/رسايل/g, "رسائل")}</span>
              </span>
              <span className="badge badge-brand">{egp(p.price_cents)}</span>
            </div>
            <ul className="small" style={{ margin: 0, paddingInlineStart: 18, lineHeight: 1.9 }}>
              <li>{ar(p.storage_gb)} جيجا مساحة</li>
              <li>{ar(p.months)} شهور</li>
              {p.domain_included ? <li>أولوية الظهور في البحث</li> : null}
              {p.name_included ? <li>اسم مخصص يظهر في البحث</li> : null}
              {p.whatsapp_messages ? <li>{ar(p.whatsapp_messages)} رسالة واتساب</li> : null}
            </ul>
            <form action={requestStorageAction} style={{ marginTop: "auto" }}>
              <input type="hidden" name="planId" value={p.id} />
              <input type="hidden" name="kind" value={current ? "renew" : "new"} />
              <SubmitButton className="btn btn-primary btn-block">{current ? "تجديد بالخطة دي" : "اطلب الخطة دي"}</SubmitButton>
            </form>
          </div>
        ))}
      </div>
      {plans.some((p) => p.plan_kind === "feature") ? (
        <>
          <div className="row between wrap gap-8" style={{ margin: "18px 0 6px" }}><span className="strong">مميزات إضافية</span></div>
          <div className="grid-2" style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {plans.filter((p) => p.plan_kind === "feature").map((p) => (
              <div key={p.id} className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
                <div className="row between wrap gap-8">
                  <span className="strong">{(p.name_ar ?? "").replace(/رسايل/g, "رسائل")}</span>
                  <span className="badge badge-brand">{egp(p.price_cents)}</span>
                </div>
                <span className="xs muted">{FEATURE_HINTS[p.feature_key ?? ""] ?? "ميزة إضافية على حسابك"}</span>
                {unitsSummary(p) ? <span className="small nowrap">{unitsSummary(p)}</span> : null}
                {p.feature_key === "domain" ? (
                  <div className="stack gap-6" style={{ marginTop: 4 }}>
                    <div className="row between wrap gap-8">
                      <span className="xs muted">حالة أولوية الظهور</span>
                      <span className={`badge ${prioInPlan && search?.status === "active" ? "badge-success" : ""}`}>
                        {!prioInPlan ? "محتاجة خطة فيها الميزة" : search?.status === "active" ? "مفعّلة" : search?.status === "pending" ? "مستنية موافقة الإدارة" : search?.status === "rejected" ? "مرفوضة" : "مش مفعّلة"}
                      </span>
                    </div>
                    {!prioInPlan ? (
                      <span className="xs muted">الميزة دي بتيجي مع خطط الاشتراك اللي فيها أولوية الظهور (زي الأكاديمية) — رقّي خطتك الأول وبعدين اطلب كلمات البحث.</span>
                    ) : search?.status === "active" ? (
                      <div className="xs muted" dir="ltr">{search.username} · {search.keywords}</div>
                    ) : (
                      <form action={requestSearchPriorityAction} className="stack gap-6">
                        <input className="input input-sm" name="username" dir="ltr" defaultValue={search?.username ?? ""} placeholder="اسم المستخدم بالإنجليزي" required />
                        <input className="input input-sm" name="keywords" defaultValue={search?.keywords ?? ""} placeholder="كلمات البحث بالعربي، مفصولة بفاصلة" required />
                        <SubmitButton className="btn btn-outline btn-sm">{search?.status === "pending" ? "حدّث الطلب" : "اطلب أولوية الظهور"}</SubmitButton>
                      </form>
                    )}
                  </div>
                ) : null}
                <form action={requestStorageAction} style={{ marginTop: "auto" }}>
                  <input type="hidden" name="planId" value={p.id} />
                  <input type="hidden" name="kind" value="new" />
                  <SubmitButton className="btn btn-outline btn-block">اطلب الميزة دي</SubmitButton>
                </form>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
