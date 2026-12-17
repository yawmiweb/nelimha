import Link from "next/link";
import { Alert, Empty, PageHead, StatusBadge } from "@/components/ui";
import { PlatformCover } from "@/components/PlatformCover";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { createTicketAction } from "@/app/app/student/actions";
import { fmtRelative } from "@/lib/format";
import { LifeBuoy } from "lucide-react";
import { StyledSelect } from "@/components/StyledSelect";
import { ar } from "@/lib/format";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/support");
  const tickets = all<any>(`SELECT * FROM support_tickets WHERE requester_user_id = ? AND subject NOT LIKE 'RETENTION-CHECK%' ORDER BY updated_at DESC`, user.id);
  const teacherScopes = all<any>(
    `SELECT c.teacher_user_id, tp.display_name FROM enrollments e
     JOIN courses c ON c.id = e.course_id JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
     WHERE e.student_user_id = ? AND e.status = 'active' GROUP BY c.teacher_user_id`, user.id
  );

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="الدعم" sub="دعم نِلِمّها للحساب والتطبيق، ودعم المدرس للأسئلة العلمية" />
      <div style={{ marginBottom: 16 }}><PlatformCover variant="support" compact /></div>
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>تذاكري</h3><span className="xs muted">{ar(tickets.length)}</span></div>
          <div className="card-body stack gap-8">
            {tickets.length === 0 ? <Empty title="لا تذاكر" hint="افتح تذكرة لو عندك مشكلة." icon={<LifeBuoy size={20} />} /> : tickets.map((t) => (
              <Link key={t.id} href={`/app/support/${t.id}`} className="soft-panel row between gap-8 hoverable">
                <span>
                  <div className="small strong">{t.subject}</div>
                  <div className="xs muted">{t.scope === "platform" ? "دعم نِلِمّها" : "دعم المدرس"} · {fmtRelative(t.updated_at)}</div>
                </span>
                <StatusBadge value={t.status} />
              </Link>
            ))}
          </div>
        </section>
        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>تذكرة جديدة</h3>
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
              <span className="label">التفاصيل</span>
              <textarea className="textarea" name="body" required placeholder="اشرح المشكلة بالتفصيل" />
            </label>
            <SubmitButton className="btn btn-primary">إرسال التذكرة</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}
