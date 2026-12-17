import { notFound } from "next/navigation";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { replyTicketAction } from "@/app/app/student/actions";
import { fmtDateTime } from "@/lib/format";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/support/${id}`);
  const ticket = get<any>(`SELECT * FROM support_tickets WHERE id = ?`, id);
  if (!ticket) notFound();
  const isStaff = ["admin", "support"].includes(user.primary_role) || (ticket.scope === "teacher" && ticket.scope_id === user.id)
    || (ticket.scope === "course" && !!ticket.scope_id && get<any>(`SELECT teacher_user_id FROM courses WHERE id = ?`, ticket.scope_id)?.teacher_user_id === user.id);
  if (ticket.requester_user_id !== user.id && !isStaff) notFound();
  const messages = all<any>(`SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at`, id);
  const courseOfTicket = ticket.scope === "course" && ticket.scope_id
    ? get<any>(`SELECT title FROM courses WHERE id = ?`, ticket.scope_id)
    : null;

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <PageHead title={ticket.subject} sub={ticket.scope === "platform" ? `دعم نِلِمّها · ${ticket.category}` : ticket.scope === "course" ? `سؤال في كورس ${courseOfTicket?.title ?? ""}`.trim() : `دعم المدرس · ${ticket.category}`} actions={<StatusBadge value={ticket.status} />} />
      <div className="stack gap-8">
        {messages.map((m) => {
          const mine = m.author_user_id === user.id;
          const staff = m.is_staff === 1;
          return (
            <div key={m.id} className="card card-pad" style={{ background: staff ? "var(--primary-soft)" : mine ? "var(--surface-2)" : "var(--card)", borderColor: staff ? "var(--line)" : "var(--line)" }}>
              <div className="row between gap-8 xs muted">
                <span className="strong">{staff ? "فريق الدعم" : mine ? "أنت" : "المستخدم"}</span>
                <span>{fmtDateTime(m.created_at)}</span>
              </div>
              <p className="small" style={{ marginTop: 6, lineHeight: 1.9 }}>{m.body}</p>
            </div>
          );
        })}
      </div>
      <div className="card card-pad" style={{ marginTop: 14 }}>
        <form action={replyTicketAction} className="form-grid-1">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <label className="field">
            <span className="label">رد</span>
            <textarea className="textarea" name="body" required placeholder="اكتب ردك…" />
          </label>
          <SubmitButton className="btn btn-primary">إرسال الرد</SubmitButton>
        </form>
        {isStaff ? <Alert tone="info">أنت ترد كفريق دعم. الرد يظهر للمستخدم ويُحدّث حالة التذكرة.</Alert> : null}
      </div>
    </div>
  );
}
