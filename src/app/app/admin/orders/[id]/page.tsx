import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, Price, StatusBadge } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "تفاصيل طلب اشتراك | نِلِمّها" };

/** طلب اشتراك واحد بكل تفاصيله: مين، على إيه، بأي طريقة، ومين راجعه. */
export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminArea("/app/admin/money", ["admin", "support"]);
  const o = get<any>(
    `SELECT o.*, c.title AS course_title, c.id AS course_id, u.full_name AS student_name, u.phone AS student_phone,
            m.label AS method_label, m.account_value, rv.full_name AS reviewer_name
       FROM subscription_orders o JOIN courses c ON c.id = o.course_id JOIN users u ON u.id = o.student_user_id
       LEFT JOIN teacher_payment_methods m ON m.id = o.payment_method_id
       LEFT JOIN users rv ON rv.id = o.reviewed_by
      WHERE o.id = ?`, id
  );
  if (!o) notFound();
  const proofs = all<any>(
    `SELECT p.*, u.full_name AS uploader FROM payment_proofs p LEFT JOIN users u ON u.id = p.uploaded_by
      WHERE p.order_id = ? ORDER BY p.created_at DESC`, id
  );
  const teacher = get<any>(`SELECT tp.display_name, u.full_name FROM courses c JOIN users u ON u.id = c.teacher_user_id
      LEFT JOIN teacher_profiles tp ON tp.user_id = u.id WHERE c.id = ?`, o.course_id);
  return (
    <div className="page stack gap-16">
      <PageHead title={`طلب ${o.reference}`} sub={o.course_title} actions={<Link href="/app/admin/money?tab=ledger" className="btn btn-outline btn-sm">سجل المدفوعات</Link>} />
      <section className="card card-pad stack gap-10">
        <div className="row between"><span className="muted small">الحالة</span><StatusBadge value={o.status} /></div>
        <div className="row between"><span className="muted small">المبلغ</span><strong><Price cents={Number(o.amount_cents ?? 0)} /></strong></div>
        <div className="row between"><span className="muted small">الطالب</span><span className="small">{o.student_name} · <span className="mono">{o.student_phone ?? "غير محدد"}</span></span></div>
        <div className="row between"><span className="muted small">المدرس</span><span className="small">{teacher?.display_name ?? teacher?.full_name ?? "غير محدد"}</span></div>
        <div className="row between"><span className="muted small">طريقة الدفع</span><span className="small">{o.method_label ?? "غير محدد"}{o.account_value ? ` · ${o.account_value}` : ""}</span></div>
        <div className="row between"><span className="muted small">اتعمل</span><span className="small">{fmtDateTime(o.created_at)}</span></div>
        <div className="row between"><span className="muted small">اتأكد</span><span className="small">{o.reviewed_at ? `${fmtDateTime(o.reviewed_at)} · ${o.reviewer_name ?? ""}` : "لسه"}</span></div>
        {o.reject_reason ? <div className="row between"><span className="muted small">سبب الرفض</span><span className="small">{o.reject_reason}</span></div> : null}
        {o.student_note ? <div className="row between"><span className="muted small">ملاحظة الطالب</span><span className="small">{o.student_note}</span></div> : null}
      </section>
      <section className="card">
        <div className="card-head"><h3>إثباتات التحويل</h3><span className="small muted">{proofs.length}</span></div>
        <div className="card-body stack gap-10">
          {proofs.length === 0 ? <p className="small muted">مفيش إثبات مرفوع على الطلب ده.</p> : proofs.map((p) => (
            <div key={p.id} className="soft-panel row between wrap gap-8">
              <div>
                <div className="small strong mono">{p.transaction_ref}</div>
                <div className="xs muted">{p.uploader ?? "غير معروف"} · {fmtDateTime(p.created_at)}</div>
              </div>
              <a href={`/api/files/${p.asset_id}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">افتح الصورة</a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
