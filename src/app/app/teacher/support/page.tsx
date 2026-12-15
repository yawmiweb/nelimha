import Link from "next/link";
import { Empty, PageHead, StatusBadge } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtRelative } from "@/lib/format";
import { LifeBuoy } from "lucide-react";

export default async function TeacherSupport() {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/support");
  const tickets = all<any>(
    `SELECT t.*, u.full_name, c.title AS course_title FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
     LEFT JOIN courses c ON t.scope = 'course' AND c.id = t.scope_id
     WHERE (t.scope = 'teacher' AND t.scope_id = ?)
        OR (t.scope = 'course' AND t.scope_id IN (SELECT id FROM courses WHERE teacher_user_id = ?))
     ORDER BY t.updated_at DESC`, user.id, user.id
  );
  const channels = all<any>(`SELECT * FROM teacher_support_channels WHERE teacher_user_id = ?`, user.id);
  return (
    <div className="page">
      <PageHead title="دعم المدرس" sub="تذاكر الطلاب الخاصة بكورساتك — منفصلة عن دعم نِلِمّها" actions={<Link href="/app/support" className="btn btn-outline btn-sm">دعم نِلِمّها</Link>} />
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>تذاكر الطلاب</h3><span className="xs muted">{tickets.length} تذكرة</span></div>
          <div className="card-body stack gap-8">
            {tickets.length === 0 ? <Empty title="لا تذاكر" hint="الأسئلة العلمية للطلاب ستظهر هنا." icon={<LifeBuoy size={20} />} /> : tickets.map((t) => (
              <Link key={t.id} href={`/app/support/${t.id}`} className="soft-panel row between gap-8 hoverable">
                <span>
                  <div className="small strong">{t.subject}</div>
                  <div className="xs muted">{t.full_name}{t.course_title ? ` · ${t.course_title}` : ""} · {fmtRelative(t.updated_at)}</div>
                </span>
                <StatusBadge value={t.status} />
              </Link>
            ))}
          </div>
        </section>
        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>وسائل دعمك الظاهرة للطلاب</h3>
          <div className="stack gap-8" style={{ marginTop: 8 }}>
            {channels.map((c) => (
              <div key={c.id} className="soft-panel">
                <div className="xs muted">{c.label}</div>
                <div className="small" style={{ wordBreak: "break-word" }}>{c.value}</div>
              </div>
            ))}
          </div>
          <Link href="/app/teacher/profile" className="btn btn-outline btn-sm" style={{ marginTop: 10 }}>تعديل من صفحتي العامة</Link>
        </section>
      </div>
    </div>
  );
}
