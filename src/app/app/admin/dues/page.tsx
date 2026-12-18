import { Alert, PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { ar, fmtDate, poundsText } from "@/lib/format";
import { BLOCK_AFTER_WARN_DAYS, WARN_AFTER_DAYS, duesOverview } from "@/lib/dues";
import { duesAction } from "./actions";

function egp(cents: number) {
  return poundsText(Math.round((cents ?? 0) / 100));
}

export default async function AdminDues({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/dues");
  const rows = duesOverview();

  return (
    <div className="page">
      <PageHead title="مستحقات المنصة" sub={`تحذير بعد ${ar(WARN_AFTER_DAYS)} يوم، وحظر مقترح بعد ${ar(BLOCK_AFTER_WARN_DAYS)} أيام من التحذير — والقرار للأدمن`} />
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}

      {rows.length === 0 ? <p className="small muted">مفيش متأخرات.</p> : (
        <div className="stack gap-8">
          {rows.map((r) => (
            <div key={r.teacher_user_id} className="card card-pad">
              <div className="row between wrap gap-8">
                <span className="strong">{r.full_name}</span>
                <span className="row gap-8 wrap">
                  {r.blocked_until || r.block_suggested ? null : r.days_late >= WARN_AFTER_DAYS ? <span className="badge badge-warn">تحذير مستحق</span> : null}
                  {r.block_suggested ? <span className="badge badge-danger">حظر مقترح</span> : null}
                  {r.blocked_until ? <span className="badge badge-danger">محظور لحد {fmtDate(r.blocked_until)}</span> : null}
                </span>
              </div>
              <div className="form-grid" style={{ marginTop: 10, gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
                <div className="soft-panel"><div className="xs muted">المستحق</div><div className="strong">{egp(r.due_cents)}</div></div>
                <div className="soft-panel"><div className="xs muted">أقدم استحقاق</div><div className="strong">{r.oldest_due_at ? fmtDate(r.oldest_due_at) : "—"}</div></div>
                <div className="soft-panel"><div className="xs muted">أيام التأخير</div><div className="strong">{ar(r.days_late)}</div></div>
                <div className="soft-panel"><div className="xs muted">آخر تحذير</div><div className="strong">{r.last_warned_at ? fmtDate(r.last_warned_at) : "مفيش"}</div></div>
              </div>
              <form action={duesAction} className="row gap-8 wrap" style={{ marginTop: 10, alignItems: "center" }}>
                <input type="hidden" name="teacherId" value={r.teacher_user_id} />
                <button className="btn btn-outline btn-sm" name="action" value="warn">إرسال تحذير</button>
                <select className="input input-sm" name="days" defaultValue="7" aria-label="مدة الحظر" style={{ maxWidth: 170 }}>
                  <option value="7">حظر أسبوع</option>
                  <option value="30">حظر شهر</option>
                  <option value="0">حظر مفتوح</option>
                </select>
                <button className="btn btn-danger btn-sm" name="action" value="block">{r.block_suggested ? "تأكيد الحظر" : "حظر"}</button>
                {r.blocked_until ? <button className="btn btn-ghost btn-sm" name="action" value="unblock">فك الحظر</button> : null}
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
