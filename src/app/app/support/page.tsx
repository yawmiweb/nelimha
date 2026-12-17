import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { PlatformCover } from "@/components/PlatformCover";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { createTicketAction } from "@/app/app/student/actions";
import { fmtRelative, ar } from "@/lib/format";
import { LifeBuoy, Paperclip } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";
import { unreadMap } from "@/lib/support";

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
  const teacherScopes = all<any>(
    `SELECT c.teacher_user_id, tp.display_name FROM enrollments e
     JOIN courses c ON c.id = e.course_id JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
     WHERE e.student_user_id = ? AND e.status = 'active' GROUP BY c.teacher_user_id`, user.id
  );
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead
        title="الدعم"
        sub={totalUnread > 0 ? `${ar(totalUnread)} رسالة جديدة مستنياك` : "محادثاتك مع فريق نِلِمّها ومع مدرسينك"}
      />
      <div style={{ marginBottom: 16 }}><PlatformCover variant="support" compact /></div>
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <section className="card">
        <div className="card-head"><h3>محادثاتي</h3><span className="xs muted">{ar(tickets.length)}</span></div>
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
                    <span className="xs muted">{t.scope === "platform" ? "دعم نِلِمّها" : "دعم المدرس"}</span>
                    <span className="chat-row-snippet">{snippet.length > 70 ? `${snippet.slice(0, 70)}…` : snippet}</span>
                  </span>
                </span>
                <span className="chat-row-end">
                  {n > 0 ? <span className="chat-unread">{ar(n)}</span> : null}
                  <StatusBadge value={t.status} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="card card-pad" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: "1rem" }}>محادثة جديدة</h3>
        <form noValidate action={createTicketAction} className="form-grid-1" style={{ marginTop: 10 }}>
          <label className="field">
            <span className="label">نوع الدعم</span>
            <StyledSelect className="select" name="scope" defaultValue="platform">
              <option value="platform">دعم نِلِمّها (حساب، تطبيق، خصوصية)</option>
              {teacherScopes.map((t) => <option key={t.teacher_user_id} value="teacher">دعم المدرس: {t.display_name}</option>)}
            </StyledSelect>
          </label>
          <label className="field">
            <span className="label">المدرس (لو اخترت دعم مدرس)</span>
            <StyledSelect className="select" name="scopeId" defaultValue="">
              <option value="">—</option>
              {teacherScopes.map((t) => <option key={t.teacher_user_id} value={t.teacher_user_id}>{t.display_name}</option>)}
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
            <input className="input" type="file" name="attachments" accept="image/*" multiple />
          </label>
          <SubmitButton className="btn btn-primary">ابدأ المحادثة</SubmitButton>
        </form>
      </section>
    </div>
  );
}
