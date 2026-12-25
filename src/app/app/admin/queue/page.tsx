import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { CheckCircle2 } from "@/components/icons";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { reviewVerificationAction } from "../actions";
import { fmtDateTime } from "@/lib/format";

const REQ_KIND: Record<string, string> = { teacher: "مدرس", student: "طالب", parent: "ولي أمر", verification: "توثيق حساب", freelancer: "فريلانسر" };

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  const admin = await requireAdminArea("/app/admin/queue", ["admin"]);
  // جلسة تجريبية: طلبات الحسابات التجريبية بس، مفيش أي متقدم حقيقي.
  const demoFilter = admin.is_demo ? "WHERE u.is_demo = 1" : "";
  const requests = all<any>(
    `SELECT v.*, u.full_name, u.phone FROM verification_requests v
     JOIN users u ON u.id = v.user_id ${demoFilter}
     ORDER BY CASE WHEN v.status = 'pending' THEN 0 ELSE 1 END, v.created_at DESC LIMIT 60`
  );
  const pending = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending");
  return (
    <div className="page">
      <PageHead title="قائمة الانتظار والمراجعة" sub="لا قبول تلقائي، كل طلب يحتاج قرارًا موثقًا" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم تسجيل القرار.</Alert></div> : null}
      <section className="stack gap-12">
        {pending.length === 0 ? <div className="card"><Empty title="لا طلبات معلقة" hint="كل الطلبات اتراجعت، مفيش حاجة مستنية قرارك." icon={<CheckCircle2 size={20} />} /></div> : pending.map((r) => (
          <div key={r.id} className="card card-pad stack gap-8">
            <div className="row between wrap gap-8">
              <span className="strong">{r.full_name}، {r.kind === "student" ? "طلب طالب" : r.kind === "teacher" ? "طلب مدرس" : r.kind === "freelancer" ? "طلب فريلانسر" : "طلب فريلانسر"}</span>
              <span className="row gap-6">
                <StatusBadge value={r.status} />
                {r.status === "pending" && Date.now() - new Date(r.created_at).getTime() > 48 * 3600e3
                  ? <span className="badge badge-danger">متأخر عن 48 ساعة</span>
                  : null}
                <span className="xs muted">{fmtDateTime(r.created_at)}</span>
              </span>
            </div>
            <div className="row gap-12 wrap small muted">
              <span className="mono">{r.phone ?? "غير محدد"}</span>
            </div>
            <div className="row gap-8 wrap">
              <Link href={`/app/admin/queue/${r.id}`} className="btn btn-outline btn-sm">الملف الكامل</Link>
              {r.document_asset_id ? (
                <a className="btn btn-outline btn-sm" href={`/api/files/${r.document_asset_id}`} target="_blank" rel="noopener">
                  عرض مستند الهوية
                </a>
              ) : (
                <span className="xs muted">مفيش مستند هوية مرفوع</span>
              )}
            </div>
            <form action={reviewVerificationAction} className="stack gap-8">
              <input type="hidden" name="requestId" value={r.id} />
              <label className="field">
                <span className="label">ملاحظة / سبب</span>
                <input className="input" name="note" placeholder="سبب القرار (يظهر للمستخدم)" />
              </label>
              <div className="trio">
                <button type="submit" name="decision" value="approved" className="btn btn-primary btn-sm">قبول</button>
                <button type="submit" name="decision" value="needs_info" className="btn btn-outline btn-sm">استكمال</button>
                <button type="submit" name="decision" value="rejected" className="btn btn-outline btn-sm">رفض</button>
              </div>
            </form>
          </div>
        ))}
      </section>

      {decided.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h3>قرارات سابقة</h3></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الاسم</th><th>النوع</th><th>المستند</th><th>الحالة</th><th>الملاحظة</th><th>التاريخ</th></tr></thead>
              <tbody>
                {decided.map((r) => (
                  <tr key={r.id}>
                    <td>{r.full_name}</td>
                    <td className="small muted">{REQ_KIND[r.kind] ?? "طلب"}</td>
                    <td>{r.document_asset_id ? <a className="small" href={`/api/files/${r.document_asset_id}`} target="_blank" rel="noopener">عرض</a> : <span className="xs muted">مفيش مستند</span>}</td>
                    <td><StatusBadge value={r.status} /></td>
                    <td className="small muted">{r.decision_note ?? "غير محدد"}</td>
                    <td className="xs muted">{r.decided_at ? fmtDateTime(r.decided_at) : "غير محدد"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
