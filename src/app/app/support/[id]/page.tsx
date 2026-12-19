import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ChatComposer } from "@/components/ChatComposer";
import { requireUser, canSeeTicket, isSupportStaff } from "@/lib/access";
import { get } from "@/lib/db";
import { replyTicketAction, setTicketStatusAction } from "@/app/app/student/actions";
import { fmtDateTime, ar } from "@/lib/format";
import { authorLabel, isTicketClosed, markTicketRead, scopeLabel, teacherIdOfTicket, ticketThread, unreadCount } from "@/lib/support";

export const dynamic = "force-dynamic";

const CHAT_ROLE: Record<string, string> = { user: "مستخدم", admin: "إدارة", staff: "فريق الدعم", system: "النظام", teacher: "مدرس", student: "طالب" };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/support/${id}`);
  const ticket = get<any>(`SELECT * FROM support_tickets WHERE id = ?`, id);
  if (!ticket) notFound();
  if (!canSeeTicket(user, ticket)) notFound();

  if (unreadCount(ticket.id, user.id) > 0) markTicketRead(ticket.id, user.id);
  const messages = ticketThread(ticket.id);
  const teacherId = teacherIdOfTicket(ticket);
  const requester = get<any>(`SELECT full_name FROM users WHERE id = ?`, ticket.requester_user_id);
  const staff = isSupportStaff(user);
  // اللي مش صاحب المحادثة هو اللي بيرد عليها (مدرس أو فريق دعم)
  const responder = user.id !== ticket.requester_user_id;
  const closed = isTicketClosed(ticket);
  const backHref = responder ? (ticket.scope === "platform" ? "/app/admin/tickets" : "/app/teacher/support") : "/app/support";

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {ticket.subject} <StatusBadge value={ticket.status} />
          </h1>
          <p className="page-sub">{scopeLabel(ticket)} · {requester?.full_name ?? "طالب"} · {ar(messages.length)} رسالة</p>
        </div>
        <div className="row gap-8 wrap">
          <Link href={backHref} className="btn btn-ghost btn-sm">رجوع</Link>
        </div>
      </div>

      <div className="chat">
        {messages.map((m) => {
          const mine = m.author_user_id === user.id;
          const who = authorLabel(m, user, teacherId);
          return (
            <div key={m.id} className={`chat-msg${mine ? " mine" : ""}`}>
              <div className="chat-meta">
                <span className="chat-who">{who.name}</span>
                {who.role && who.role !== who.name ? <span className="chat-role">{CHAT_ROLE[who.role] ?? who.role}</span> : null}
                <span className="chat-time">{fmtDateTime(m.created_at)}</span>
              </div>
              {m.body ? <div className="bubble">{m.body}</div> : null}
              {m.attachments.length > 0 ? (
                <div className="chat-attach">
                  {m.attachments.map((a) => (
                    a.kind === "image" ? (
                      <a key={a.id} href={`/api/files/${a.id}`} target="_blank" rel="noreferrer" className="chat-img-link">
                        <img src={`/api/files/${a.id}`} alt="مرفق" className="chat-img" />
                      </a>
                    ) : a.kind === "audio" ? (
                      <audio key={a.id} controls preload="metadata" className="chat-audio" src={`/api/files/${a.id}`} />
                    ) : (
                      <a key={a.id} href={`/api/files/${a.id}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">فتح المرفق</a>
                    )
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {closed ? (
        <div className="card card-pad chat-closed">
          <div>
            <p className="small strong">المحادثة اتقفلت</p>
            <p className="xs muted">
              {responder ? "المشكلة اتحلت والمحادثة اتقفلت. مش بتظهر للطالب في قايمته." : "المشكلة اتحلت. لو محتاج حاجة تانية، ابدأ محادثة جديدة وهنرد عليك."}
            </p>
          </div>
          {staff ? (
            <form action={setTicketStatusAction}>
              <input type="hidden" name="ticketId" value={ticket.id} />
              <input type="hidden" name="status" value="in_review" />
              <SubmitButton className="btn btn-outline btn-sm">أرجعها مفتوحة</SubmitButton>
            </form>
          ) : responder ? null : (
            <Link href="/app/support" className="btn btn-primary btn-sm">ابدأ محادثة جديدة</Link>
          )}
        </div>
      ) : (
        <>
          <ChatComposer action={replyTicketAction} ticketId={ticket.id} />
          <div className="chat-foot">
            <span className="xs muted">
              {responder ? "أنت بترد على الطالب، ردك بيظهرله ويوصله إشعار." : "هنرد عليك هنا، وهيوصلك إشعار بالرد."}
            </span>
            <form action={setTicketStatusAction}>
              <input type="hidden" name="ticketId" value={ticket.id} />
              <input type="hidden" name="status" value="closed" />
              <SubmitButton className="btn btn-ghost btn-sm" confirm="المحادثة هتتقفل ومش هتقدر تكتب فيها لحد ما تفتحها تاني." confirmTitle="تقفل المحادثة؟">
                اقفل المحادثة
              </SubmitButton>
            </form>
          </div>
        </>
      )}

      {ticket.scope === "course" && ticket.scope_id ? (
        <div style={{ marginTop: 12 }}>
          <Alert tone="info">السؤال متعلق بكورس، المدرس بيشوفه من صفحة دعم المدرس.</Alert>
        </div>
      ) : null}
    </div>
  );
}
