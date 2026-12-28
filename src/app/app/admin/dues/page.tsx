import { Wallet } from "@/components/icons";
import { Alert, PageHead, Empty } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { ar, countN, fmtDate, poundsText } from "@/lib/format";
import { BLOCK_AFTER_WARN_DAYS, WARN_AFTER_DAYS, duesOverview, paidChargesTotal } from "@/lib/dues";
import { duesAction } from "./actions";

function egp(cents: number) {
  return poundsText(Math.round((cents ?? 0) / 100));
}

const FILTERS = [
  { k: "all", label: "الكل" },
  { k: "late", label: "متأخر" },
  { k: "warned", label: "تحذير مبعوت" },
  { k: "blocked", label: "محظور" },
  { k: "paid", label: "مسدد" },
] as const;

export default async function AdminDues({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; filter?: string }> }) {
  const sp = await searchParams;
  await requireAdminArea("/app/admin/dues", ["admin"]);
  const filter = (FILTERS.some((f) => f.k === sp.filter) ? sp.filter : "all") as string;
  const all = duesOverview();
  const rows = all.filter((r) => {
    if (filter === "late") return r.days_late > 0 && !r.blocked_until;
    if (filter === "warned") return !!r.last_warned_at && !r.blocked_until;
    if (filter === "blocked") return !!r.blocked_until;
    return true;
  });
  const totalDue = all.reduce((s, r) => s + Number(r.due_cents ?? 0), 0);
  const paidTotal = paidChargesTotal();

  return (
    <div className="page">
      <PageHead title="مستحقات المنصة" sub={`تحذير بعد ${ar(WARN_AFTER_DAYS)} يوم، وحظر مقترح بعد ${ar(BLOCK_AFTER_WARN_DAYS)} أيام من التحذير، والقرار للأدمن`} />
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="form-grid" style={{ marginBottom: 12, gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
        <div className="soft-panel"><div className="xs muted">إجمالي المستحقات</div><div className="strong">{egp(totalDue)}</div></div>
        <div className="soft-panel"><div className="xs muted">المسدد</div><div className="strong">{egp(paidTotal)}</div></div>
      </div>

      <div className="row gap-8 wrap" style={{ marginBottom: 12 }}>
        {FILTERS.map((f) => (
          <a key={f.k} href={`/app/admin/dues?filter=${f.k}`} className={`btn btn-sm ${filter === f.k ? "btn-primary" : "btn-outline"}`}>{f.label}</a>
        ))}
      </div>

      {rows.length === 0 ? <Empty icon={<Wallet size={22} />} title="مفيش متأخرات" hint="كل المدرسين مسددين. أي متأخر هيظهر هنا أول ما يستحق." /> : (
        <div className="stack gap-8">
          {rows.map((r) => (
            <div key={r.teacher_user_id} className="card card-pad">
              <div className="row wrap gap-8" style={{ alignItems: "center" }}>
                <span className="strong">{r.full_name}</span>
                <span className="row gap-8 wrap">
                  {r.blocked_until || r.block_suggested ? null : r.days_late >= WARN_AFTER_DAYS ? <span className="badge badge-warn">تحذير مستحق</span> : null}
                  {r.block_suggested ? <span className="badge badge-danger">حظر مقترح</span> : null}
                  {r.blocked_until ? <span className="badge badge-danger">محظور لحد {fmtDate(r.blocked_until)}</span> : null}
                </span>
              </div>
              <div className="form-grid kpi-2" style={{ marginTop: 10 }}>
                <div className="soft-panel"><div className="xs muted">المستحق</div><div className="strong">{egp(r.due_cents)}</div></div>
                <div className="soft-panel"><div className="xs muted">أقدم استحقاق</div><div className="strong">{r.oldest_due_at ? fmtDate(r.oldest_due_at) : "غير محدد"}</div></div>
                <div className="soft-panel"><div className="xs muted">أيام التأخير</div><div className="strong">{ar(r.days_late)}</div></div>
                <div className="soft-panel"><div className="xs muted">آخر تحذير</div><div className="strong">{r.last_warned_at ? fmtDate(r.last_warned_at) : "مفيش"}</div></div>
              </div>
              <form action={duesAction} className="stack gap-8" style={{ marginTop: 10 }}>
                <input type="hidden" name="teacherId" value={r.teacher_user_id} />
                <div className="stack gap-8 review-actions">
                  <button className="btn btn-outline btn-sm" name="action" value="warn" disabled={!r.warn_allowed} title={r.warn_allowed ? "" : "التحذير بعد 30 يوم على تاريخ الاستحقاق"}>إرسال تحذير</button>
                  {!r.warn_allowed ? <span className="xs muted">التحذير بيتاح بعد {ar(WARN_AFTER_DAYS)} يوم من تاريخ الاستحقاق.</span> : null}
                  <select className="input input-sm" name="days" defaultValue="7" aria-label="مدة الحظر">
                    <option value="7">حظر أسبوع</option>
                    <option value="30">حظر شهر</option>
                    <option value="0">حظر مفتوح</option>
                  </select>
                  <button className="btn btn-danger btn-sm" name="action" value="block" disabled={!r.block_allowed && !r.block_suggested} title={r.block_allowed || r.block_suggested ? "" : `الحظر بعد ${countN(WARN_AFTER_DAYS, "day")} + تحذير مبعوت + ${countN(BLOCK_AFTER_WARN_DAYS, "day")}`}>
                    حظر
                  </button>
                  {r.blocked_until ? <button className="btn btn-outline btn-sm" name="action" value="unblock">فك الحظر</button> : null}
                </div>
                <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
                  <input className="input input-sm" name="reason" placeholder="سبب الحظر المبكر (اختياري)" style={{ maxWidth: 240 }} />
                  <label className="row gap-6 xs muted" style={{ alignItems: "center" }}><input className="switch" type="checkbox" name="force" value="1" />حظر مبكر</label>
                </div>
                {r.blocked_until || r.block_allowed || r.block_suggested ? null : (
                  <p className="xs muted" style={{ margin: 0 }}>
                    {!r.warn_allowed
                      ? `التحذير متاح بعد ${countN(WARN_AFTER_DAYS, "day")} من التأخر، والحظر بعده بـ${countN(BLOCK_AFTER_WARN_DAYS, "day")}، التأخر الحالي ${countN(r.days_late, "day")}`
                      : `الحظر متاح بعد ${countN(BLOCK_AFTER_WARN_DAYS, "day")} من التحذير`}
                  </p>
                )}
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
