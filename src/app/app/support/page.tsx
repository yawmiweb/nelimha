import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ChatComposer } from "@/components/ChatComposer";
import { requireUser, canSeeTicket, isSupportStaff } from "@/lib/access";
import { all, get } from "@/lib/db";
import { createTicketAction, replyTicketAction, setTicketStatusAction } from "@/app/app/student/actions";
import { fmtRelative, fmtDateTime, ar, countN } from "@/lib/format";
import { LifeBuoy, Paperclip } from "@/components/icons";
import { StyledSelect } from "@/components/StyledSelect";
import { authorLabel, isTicketClosed, markTicketRead, relatedTeachers, scopeLabel, teacherIdOfTicket, ticketThread, unreadCount, unreadMap } from "@/lib/support";
import { listFaqs, supportText } from "@/lib/support-content";

export const dynamic = "force-dynamic";

const CHAT_ROLE: Record<string, string> = { user: "مستخدم", admin: "إدارة", staff: "فريق الدعم", system: "النظام", teacher: "مدرس", student: "طالب" };

/**
 * الدعم: صفحة واحدة بقايمتين.
 * - من غير ?t: قايمة المحادثات + الأسئلة الشائعة + بداية محادثة جديدة.
 * - مع ?t: المحادثة نفسها على الشاشة (قالب شات ثابت)، والأسئلة الشائعة فوق مربع الكتابة.
 */
// قائمة المحادثات: الصفحة نفسها بدون معرّف تذكرة، فالمتصفح بيرجع للقائمة.
const SUPPORT_LIST = "/app/support";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ t?: string; ask?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/support");
  const welcome = supportText("welcome");
  const faqs = listFaqs(true);
  const unread = unreadMap(user.id);

  const tickets = all<any>(
    `SELECT t.*,
            (SELECT m.body FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_body,
            (SELECT m.created_at FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_at,
            (SELECT a.kind FROM ticket_attachments ta JOIN media_assets a ON a.id = ta.asset_id
              WHERE ta.message_id IN (SELECT m.id FROM ticket_messages m WHERE m.ticket_id = t.id)
              ORDER BY a.created_at DESC LIMIT 1) AS last_kind
       FROM support_tickets t
      WHERE t.requester_user_id = ? AND t.subject NOT LIKE 'RETENTION-CHECK%'
        AND t.status NOT IN ('closed','resolved')
      ORDER BY COALESCE(last_at, t.updated_at) DESC`, user.id
  );
  const totalUnread = tickets.reduce((a: number, t: any) => a + (unread[t.id] ?? 0), 0);

  const active = sp.t ? get<any>(`SELECT * FROM support_tickets WHERE id = ?`, sp.t) : null;
  const openTicket = active && canSeeTicket(user, active) ? active : null;

  if (openTicket) {
    if (unreadCount(openTicket.id, user.id) > 0) markTicketRead(openTicket.id, user.id);
    const messages = ticketThread(openTicket.id);
    const teacherId = teacherIdOfTicket(openTicket);
    const responder = user.id !== openTicket.requester_user_id;
    const closed = isTicketClosed(openTicket);
    const staff = isSupportStaff(user);
    return (
      <div className="page support-chat-page" style={{ maxWidth: 900 }}>
        <div className="page-head">
          <div>
            <h1 className="page-title support-chat-title"><span>{openTicket.subject}</span> <StatusBadge value={openTicket.status} /></h1>
            <p className="page-sub">{scopeLabel(openTicket)} · {countN(messages.length, "message")}</p>
          </div>
          <div className="row gap-8 wrap">
            <Link href={SUPPORT_LIST} className="btn btn-ghost btn-sm">رجوع للمحادثات</Link>
          </div>
        </div>

        <div className="support-welcome" style={{ marginBottom: 12 }}>
          <span className="support-welcome-dot" aria-hidden="true"><LifeBuoy size={15} /></span>
          <p className="small" style={{ margin: 0 }}>{welcome}</p>
        </div>

        {sp.error ? <div style={{ marginBottom: 12 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

        <div className="chat">
          {messages.length === 0 ? <p className="small muted">مفيش رسايل لسه في المحادثة دي.</p> : null}
          {messages.map((m: any) => {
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
                {m.attachments?.length > 0 ? (
                  <div className="chat-attach">
                    {m.attachments.map((a: any) => (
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
              <p className="xs muted">{responder ? "المشكلة اتحلت والمحادثة اتقفلت." : "المشكلة اتحلت. لو محتاج حاجة تانية، ابدأ محادثة جديدة وهنرد عليك."}</p>
            </div>
            {staff ? (
              <form action={setTicketStatusAction}>
                <input type="hidden" name="ticketId" value={openTicket.id} />
                <input type="hidden" name="status" value="in_review" />
                <SubmitButton className="btn btn-outline btn-sm">أرجعها مفتوحة</SubmitButton>
              </form>
            ) : responder ? null : (
              <Link href={`${SUPPORT_LIST}#new-ticket`} className="btn btn-primary btn-sm">ابدأ محادثة جديدة</Link>
            )}
          </div>
        ) : (
          <>
            {faqs.length > 0 ? (
              <details className="faq-before-write">
                <summary>ممكن تلاقي إجابتك في الأسئلة الشائعة</summary>
                <div className="stack gap-6" style={{ marginTop: 8 }}>
                  {faqs.map((f) => (
                    <details key={f.id} className="faq-item">
                      <summary>{f.question}</summary>
                      <p className="small muted" style={{ margin: "6px 0 8px" }}>{f.answer}</p>
                      <Link href={`/app/support?t=${openTicket.id}&ask=${encodeURIComponent(f.question)}`} className="btn btn-outline btn-sm">ابعت كرسالة</Link>
                    </details>
                  ))}
                </div>
              </details>
            ) : null}
            <ChatComposer action={replyTicketAction} ticketId={openTicket.id} seed={sp.ask ?? ""} />
            <div className="chat-foot">
              <span className="xs muted">{responder ? "أنت بترد على الطالب، ردك بيظهرله ويوصله إشعار." : "هنرد عليك هنا، وهيوصلك إشعار بالرد."}</span>
              <form action={setTicketStatusAction}>
                <input type="hidden" name="ticketId" value={openTicket.id} />
                <input type="hidden" name="status" value="closed" />
                <SubmitButton className="btn btn-ghost btn-sm" confirm="المحادثة هتتقفل ومش هتقدر تكتب فيها لحد ما تفتحها تاني." confirmTitle="تقفل المحادثة؟">
                  اقفل المحادثة
                </SubmitButton>
              </form>
            </div>
          </>
        )}
      </div>
    );
  }

  const teacherScopes = relatedTeachers(user.id);
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="الدعم" sub="عندك مشكلة؟ ابعتلنا" />
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="support-welcome" style={{ marginBottom: 14 }}>
        <span className="support-welcome-dot" aria-hidden="true"><LifeBuoy size={15} /></span>
        <p className="small" style={{ margin: 0 }}>{welcome}</p>
      </div>

      {faqs.length > 0 ? (
        <section className="card card-pad" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: "1rem", marginTop: 0 }}>أسئلة شائعة</h3>
          <div className="stack gap-6">
            {faqs.map((f) => (
              <details key={f.id} className="faq-item">
                <summary>{f.question}</summary>
                <p className="small muted" style={{ margin: "6px 0 8px" }}>{f.answer}</p>
                <Link href={`/app/support?ask=${encodeURIComponent(f.question)}#new-ticket`} className="btn btn-outline btn-sm">ابعت كرسالة</Link>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-head"><h3>محادثاتي</h3>{totalUnread > 0 ? <span className="chat-unread">{ar(totalUnread)}</span> : null}</div>
        <div className="card-body stack gap-8">
          {tickets.length === 0 ? (
            <Empty title="مفيش محادثات لسه" hint="افتح محادثة لو عندك مشكلة أو سؤال." icon={<LifeBuoy size={20} />} />
          ) : tickets.map((t) => {
            const n = unread[t.id] ?? 0;
            const snippet = String(t.last_body ?? "").trim() || (t.last_kind === "audio" ? "تسجيل صوتي" : t.last_kind === "image" ? "صورة" : "مرفق");
            return (
              <Link key={t.id} href={`/app/support?t=${t.id}`} className={`chat-row${n > 0 ? " unread" : ""}`}>
                <span className="chat-row-avatar"><LifeBuoy size={16} /></span>
                <span className="chat-row-main">
                  <span className="chat-row-top">
                    <span className="small strong">{t.subject}</span>
                    <span className="xs muted">{fmtRelative(t.last_at ?? t.updated_at)}</span>
                  </span>
                  <span className="chat-row-sub">
                    <span className="xs muted chat-row-scope">{t.scope === "platform" ? "دعم نِلِمّها" : "دعم المدرس"}</span>
                    <span className="chat-row-dot" aria-hidden="true">·</span>
                    <span className="chat-row-snippet">{snippet.length > 70 ? `${snippet.slice(0, 70)}…` : snippet}</span>
                  </span>
                </span>
                <span className="chat-row-end">{n > 0 ? <span className="chat-unread">{ar(n)}</span> : null}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="new-ticket" className="card card-pad" style={{ marginTop: 14, scrollMarginTop: 90 }}>
        <h3 style={{ fontSize: "1rem" }}>محادثة جديدة</h3>
        <form noValidate action={createTicketAction} className="form-grid-1" style={{ marginTop: 10 }}>
          <label className="field">
            <span className="label">مين اللي هيرد عليك؟</span>
            <StyledSelect className="select" name="target" defaultValue="platform">
              <option value="platform">دعم نِلِمّها، حساب، تطبيق، خصوصية</option>
              {teacherScopes.map((t) => (
                <option key={t.teacher_user_id} value={`teacher:${t.teacher_user_id}`}>دعم المدرس: {t.display_name}</option>
              ))}
            </StyledSelect>
          </label>
          <label className="field">
            <span className="label">التصنيف</span>
            <StyledSelect className="select" name="category" defaultValue="الحساب وتسجيل الدخول">
              {["الحساب وتسجيل الدخول", "التحقق والقبول", "مشكلة في التطبيق", "الخصوصية والأمان", "الاشتراك والدفع", "استفسار تعليمي", "بلاغ", "أخرى"].map((c) => <option key={c}>{c}</option>)}
            </StyledSelect>
          </label>
          <label className="field">
            <span className="label">الموضوع</span>
            <input className="input" name="subject" required placeholder="موضوع مختصر" defaultValue={sp.ask ? sp.ask.slice(0, 80) : ""} />
          </label>
          <label className="field">
            <span className="label">الرسالة الأولى</span>
            <textarea className="textarea" name="body" placeholder="اشرح المشكلة بالتفصيل، وتقدر ترفق صورة كمان." defaultValue={sp.ask ? `عندي سؤال: ${sp.ask}` : ""} />
          </label>
          <label className="field">
            <span className="label"><Paperclip size={13} /> صورة (اختياري)</span>
            <label className="btn btn-outline btn-block" style={{ cursor: "pointer" }}>
              اختار صورة من جهازك
              <input type="file" name="attachments" accept="image/*" multiple className="sr-only" />
            </label>
          </label>
          <SubmitButton className="btn btn-primary">ابدأ المحادثة</SubmitButton>
        </form>
      </section>
    </div>
  );
}
