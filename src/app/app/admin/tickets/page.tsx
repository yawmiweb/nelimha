import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { updateTicketStatusAction } from "../actions";
import { fmtRelative } from "@/lib/format";
import { MessageSquare } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";

export default async function AdminTickets({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  const staff = await requireRoles(["admin", "support"], "/app/admin/tickets");
  const tickets = all<any>(
    `SELECT t.*, u.full_name FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
     WHERE t.scope = 'platform' AND t.subject NOT LIKE 'RETENTION-CHECK%' ${staff.is_demo ? "AND u.is_demo = 1" : ""}
     ORDER BY CASE WHEN t.status IN ('new','in_review') THEN 0 ELSE 1 END, t.updated_at DESC`
  );
  return (
    <div className="page">
      <PageHead title="الدعم المركزي" sub="تذاكر نِلِمّها فقط — دعم المدرس والفريلانسر منفصل" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم تحديث الحالة.</Alert></div> : null}
      {tickets.length === 0 ? <div className="card"><Empty title="لا تذاكر" icon={<MessageSquare size={20} />} /></div> : (
        <div className="stack gap-8">
          {tickets.map((t) => (
            <div key={t.id} className="card card-pad row between wrap gap-8">
              <span>
                <Link href={`/app/support/${t.id}`} className="small strong">{t.subject}</Link>
                <div className="xs muted">{t.full_name} · {t.category} · {fmtRelative(t.updated_at)}</div>
              </span>
              <span className="row gap-6">
                <StatusBadge value={t.status} />
                <form action={updateTicketStatusAction} className="row gap-4">
                  <input type="hidden" name="ticketId" value={t.id} />
                  <StyledSelect className="select" name="status" defaultValue="in_review" style={{ minHeight: 34, fontSize: ".78rem" }}>
                    {[["in_review", "قيد المراجعة"], ["waiting_user", "بانتظار المستخدم"], ["resolved", "تم الحل"], ["escalated", "تصعيد"], ["closed", "مغلقة"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </StyledSelect>
                  <SubmitButton className="btn btn-ghost btn-sm">تحديث</SubmitButton>
                </form>
                <Link href={`/app/support/${t.id}`} className="btn btn-outline btn-sm">فتح</Link>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
