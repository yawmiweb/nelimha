import { Alert, DateText, Empty, PageHead, StatusBadge } from "@/components/ui";
import { Users } from "@/components/icons";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { requestLinkAction, respondLinkAction } from "../actions";
import { fmtDateTime } from "@/lib/format";
import { ar } from "@/lib/format";

export default async function ParentLink({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["parent"], "/app/parent/link");
  const links = all<any>(
    `SELECT l.*, u.full_name, u.phone FROM parent_student_links l JOIN users u ON u.id = l.student_user_id WHERE l.parent_user_id = ?`, user.id
  );
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead title="ربط طالب" sub="الربط يحتاج تأكيدًا، ولا يعطيك إلا بيانات أبنائك" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم تحديث الربط.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <form action={requestLinkAction} className="row gap-8 wrap">
          <label className="field" style={{ flex: 1, minWidth: 220 }}>
            <span className="label">رقم هاتف الطالب</span>
            <input className="input mono" name="phone" required placeholder="رقم الموبايل" />
          </label>
          <div className="field" style={{ justifyContent: "end" }}><SubmitButton className="btn btn-primary">إرسال طلب ربط</SubmitButton></div>
        </form>
      </div>
      <section className="card">
        <div className="card-head"><h3>الطلبات والروابط</h3><span className="xs muted">{ar(links.length)}</span></div>
        <div className="card-body stack gap-8">
          {links.length === 0 ? <Empty title="لا روابط" hint="اربط حساب ابنك برقم هاتفه، وهتشوف نتائجه وواجباته هنا." icon={<Users size={20} />} /> : links.map((l) => (
            <div key={l.id} className="soft-panel row between gap-8" style={{ flexWrap: "wrap" }}>
              <span style={{ minWidth: 0 }}>
                <div className="small strong">{l.full_name}</div>
                <div className="xs muted mono">{l.phone} · <DateText value={l.created_at} /></div>
              </span>
              <span className="row gap-6" style={{ flexWrap: "wrap", marginInlineStart: "auto" }}>
                <StatusBadge value={l.status} />
                {l.status === "active" && !l.decided_at ? (
                  <>
                    <span className="xs muted">محتاج تأكيد تاني من الطالب</span>
                    <form action={requestLinkAction}>
                      <input type="hidden" name="phone" value={l.phone ?? ""} />
                      <SubmitButton className="btn btn-ghost btn-sm">إعادة إرسال الطلب</SubmitButton>
                    </form>
                  </>
                ) : null}
                {l.status === "pending" && l.requested_by === "student" ? (
                  <>
                    <form action={respondLinkAction}><input type="hidden" name="linkId" value={l.id} /><input type="hidden" name="decision" value="accept" /><SubmitButton className="btn btn-ghost btn-sm">تأكيد</SubmitButton></form>
                    <form action={respondLinkAction}><input type="hidden" name="linkId" value={l.id} /><input type="hidden" name="decision" value="reject" /><SubmitButton className="btn btn-ghost btn-sm">إلغاء</SubmitButton></form>
                  </>
                ) : l.status === "pending" ? (
                  <span className="xs muted">بانتظار تأكيد الطالب</span>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
