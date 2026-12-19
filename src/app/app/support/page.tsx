import Link from "next/link";
import { Alert, Empty, PageHead } from "@/components/ui";
import { PlatformCover } from "@/components/PlatformCover";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { createTicketAction } from "@/app/app/student/actions";
import { fmtRelative, ar } from "@/lib/format";
import { LifeBuoy, Paperclip } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";
import { relatedTeachers, unreadMap } from "@/lib/support";
import { listFaqs, supportText } from "@/lib/support-content";

export const dynamic = "force-dynamic";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/support");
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
  const unread = unreadMap(user.id);
  const faqs = listFaqs(true);
  const welcome = supportText("welcome");
  // المدرسون المتاحين: كورسات الطالب نفسه، وكورسات أبنائه لو هو ولي أمر.
  const teacherScopes = relatedTeachers(user.id);
  // العدّاد يعدّ اللي ظاهر في القائمة بس، تذكرة مقفولة مش بتظهر ومش بتتحسب.
  const totalUnread = tickets.reduce((a: number, t: any) => a + (unread[t.id] ?? 0), 0);

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead
        title="الدعم"
        sub="عندك مشكلة؟ ابعتلنا"
      />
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
                <p className="small muted" style={{ margin: "6px 0 0" }}>{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <section className="card">
        <div className="card-head"><h3>محادثاتي</h3>{totalUnread > 0 ? <span className="chat-unread">{ar(totalUnread)}</span> : null}</div>
        <div className="card-body stack gap-8">
          {tickets.length === 0 ? (
            <Empty title="مفيش محادثات لسه" hint="افتح محادثة لو عندك مشكلة أو سؤال." icon={<LifeBuoy size={20} />} />
          ) : tickets.map((t) => {
            const n = unread[t.id] ?? 0;
            const snippet = String(t.last_body ?? "").trim() || (t.last_kind === "audio" ? "تسجيل صوتي" : t.last_kind === "image" ? "صورة" : "مرفق");
            return (
              <Link key={t.id} href={`/app/support/${t.id}`} className={`chat-row${n > 0 ? " unread" : ""}`}>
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
                <span className="chat-row-end">
                  {n > 0 ? <span className="chat-unread">{ar(n)}</span> : null}
                </span>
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
            <input className="input" name="subject" required placeholder="موضوع مختصر" />
          </label>
          <label className="field">
            <span className="label">الرسالة الأولى</span>
            <textarea className="textarea" name="body" placeholder="اشرح المشكلة بالتفصيل، وتقدر ترفق صورة كمان." />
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
