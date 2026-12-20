import Link from "next/link";
import { PageHead, Empty } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { markNotificationsReadAction } from "@/app/app/student/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtRelative, ar } from "@/lib/format";
import { Bell } from "@/components/icons";

export default async function NotificationsPage() {
  const user = await requireUser("/app/notifications");
  const rows = all<any>(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`, user.id);
  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <PageHead title="الإشعارات" sub="كل التنبيهات الخاصة بحسابك" actions={
        <form action={markNotificationsReadAction}><SubmitButton className="btn btn-outline btn-sm">تحديد الكل كمقروء</SubmitButton></form>
      } />
      {rows.length === 0 ? <div className="card"><Empty title="لا إشعارات" hint="أي نتيجة أو كورس جديد أو رد على سؤال هيوصلك هنا." icon={<Bell size={20} />} action={<Link href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</Link>} /></div> : (
        <div className="stack gap-8">
          {rows.map((n) => (
            <div key={n.id} className="card card-pad" style={{ borderColor: n.read_at ? "var(--line)" : "var(--primary)", background: n.read_at ? "var(--card)" : "var(--primary-soft)" }}>
              <div className="row between gap-8">
                <span className="strong small">{ar(n.title)}</span>
                <span className="xs muted" style={{ whiteSpace: "nowrap" }}>{fmtRelative(n.created_at)}</span>
              </div>
              <p className="small muted" style={{ marginTop: 4 }}>{ar(n.body)}</p>
              {n.link ? <Link href={n.link} className="small strong" style={{ color: "var(--primary)", display: "inline-block", marginTop: 6 }}>فتح ←</Link> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
