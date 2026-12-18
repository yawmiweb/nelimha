import { Alert, PageHead, Pct } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { ar, fmtDate, poundsText } from "@/lib/format";
import { currentStorage, freeAllowance, gbText, storagePercent, teacherDues, usageByCourse } from "@/lib/storage";
import { CHANNEL_LABELS, creditsSummary } from "@/lib/credits";

function egp(cents: number) {
  const pounds = Math.round((cents ?? 0) / 100);
  return pounds === 0 ? "مجاني" : poundsText(pounds);
}

export default async function TeacherStorage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher"], "/app/teacher/storage");
  const current = currentStorage(user.id);
  const dues = teacherDues(user.id);
  const usage = usageByCourse(user.id);
  const usedNow = usage.reduce((a: number, u: any) => a + Number(u.bytes ?? 0), 0);
  const freeBytes = freeAllowance().gb * 1024 * 1024 * 1024;
  const credits = (["whatsapp", "sms"] as const).map((ch) => ({ ch, sum: creditsSummary(user.id, ch) }));
  const extraBytes = current ? Math.max(0, Number(current.used_bytes ?? 0) - usedNow) : 0;
  const pct = current ? storagePercent(current.quota_bytes, usedNow) : 0;

  return (
    <div className="page">
      <PageHead title="مساحة التخزين" sub="استهلاكك من المساحة، وتوزيعه على كورساتك، والمستحق للمنصة" />
      {sp.saved ? <Alert tone="success">طلبك اتبعت، وهيظهر هنا أول ما الإدارة تعتمده.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
          <span className="strong">اشتراكك الحالي</span>
          {current ? <span className="badge badge-success">{(current.plan_name ?? "خطة مخصصة")}</span> : <span className="badge">مفيش اشتراك</span>}
          {current?.ends_at ? <span className="xs muted">بينتهي {fmtDate(current.ends_at)}</span> : null}
        </div>
        {current ? (
          <>
            <div className="form-grid" style={{ marginTop: 12, gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
              <div className="soft-panel"><div className="xs muted">المستخدم</div><div className="strong">{gbText(usedNow)}</div></div>
              <div className="soft-panel"><div className="xs muted">المتاح</div><div className="strong">{gbText(current.quota_bytes)}</div></div>
              <div className="soft-panel"><div className="xs muted">الباقة</div><div className="strong">{(current.plan_name ?? "خطة مخصصة")}</div></div>
            </div>
            {extraBytes > 0 ? (
              <div className="xs muted" style={{ marginTop: 8 }}>منها {gbText(extraBytes)} ملفات مش جوه كورس (رفع مباشر على حسابك) — والباقي موزّع على الكورسات تحت.</div>
            ) : null}
            <div className={`meter${pct >= 90 ? " is-high" : ""}`} style={{ marginTop: 8 }}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="xs muted" style={{ marginTop: 6 }}><Pct value={pct} /> مستخدم</div>
            {Number(current.quota_bytes ?? 0) === 0 ? (
              <p className="small muted" style={{ margin: "8px 0 0" }}>مفيش باقة تخزين — المساحة دي ملفاتك اللي على المنصة. اشترك في باقة تخزين عشان ترفع أكتر.</p>
            ) : null}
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
                — {String(c.title ?? "")} · {egp(Number(c.amount_cents))} · مستحق من {fmtDate(c.due_at ?? c.created_at)}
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

      <p className="xs muted" style={{ marginTop: 10 }}>باقات المساحة والمميزات الإضافية بتفعّلها إدارة المنصة — تواصل معها لو محتاج مساحة أكبر.</p>
    </div>
  );
}
