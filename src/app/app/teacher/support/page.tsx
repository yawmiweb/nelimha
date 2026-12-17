import Link from "next/link";
import { PageHead, Tabs } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ar } from "@/lib/format";
import { SupportInbox } from "@/components/SupportInbox";
import { unreadMap } from "@/lib/support";

export const dynamic = "force-dynamic";

export default async function TeacherSupport({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const sp = await searchParams;
  const f = ["open", "closed", "all"].includes(String(sp.f)) ? String(sp.f) : "open";
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/support");
  const scopeWhere = `((t.scope = 'teacher' AND t.scope_id = ?) OR (t.scope = 'course' AND t.scope_id IN (SELECT id FROM courses WHERE teacher_user_id = ?)))`;
  const filterWhere = f === "open" ? "AND t.status NOT IN ('closed','resolved')" : f === "closed" ? "AND t.status IN ('closed','resolved')" : "";

  const rows = all<any>(
    `SELECT t.*, u.full_name AS requester_name,
            (SELECT m.body FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_body,
            (SELECT m.created_at FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_at
       FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
      WHERE ${scopeWhere} ${filterWhere}
      ORDER BY COALESCE(last_at, t.updated_at) DESC`, user.id, user.id
  );
  const openCount = Number(get<any>(
    `SELECT COUNT(*) c FROM support_tickets t WHERE ${scopeWhere} AND t.status NOT IN ('closed','resolved')`, user.id, user.id
  )?.c ?? 0);
  const closedCount = Number(get<any>(
    `SELECT COUNT(*) c FROM support_tickets t WHERE ${scopeWhere} AND t.status IN ('closed','resolved')`, user.id, user.id
  )?.c ?? 0);
  const unread = unreadMap(user.id);
  const channels = all<any>(`SELECT * FROM teacher_support_channels WHERE teacher_user_id = ?`, user.id);
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);

  return (
    <div className="page">
      <PageHead
        title="دعم المدرس"
        sub={totalUnread > 0 ? `${ar(totalUnread)} رسالة جديدة من طلابك` : "أسئلة طلابك في كورساتك — منفصلة عن دعم نِلِمّها"}
        actions={<Link href="/app/support" className="btn btn-outline btn-sm">دعم نِلِمّها</Link>}
      />
      <Tabs
        active={f}
        items={[
          { href: "/app/teacher/support", label: `مفتوحة (${ar(openCount)})` },
          { href: "/app/teacher/support?f=closed", label: `مقفولة (${ar(closedCount)})` },
          { href: "/app/teacher/support?f=all", label: "الكل" },
        ]}
      />
      <div style={{ marginTop: 14 }}>
        <SupportInbox
          rows={rows.map((r) => ({ ...r, unread: unread[r.id] ?? 0 }))}
          emptyTitle={f === "closed" ? "مفيش محادثات مقفولة" : "مفيش أسئلة لسه"}
          emptyHint="لما طالب يفتح محادثة معاك أو يسأل في كورس، هتلاقيها هنا."
        />
      </div>

      <section className="card card-pad" style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: "1rem" }}>وسائل دعمك الظاهرة للطلاب</h3>
        <div className="stack gap-8" style={{ marginTop: 8 }}>
          {channels.length === 0 ? <p className="small muted">مفيش وسائل مضافة. ضيفها من صفحتك العامة عشان الطلاب يوصلوك برة المنصة كمان.</p> : channels.map((c) => (
            <div key={c.id} className="soft-panel">
              <div className="xs muted">{c.label}</div>
              <div className="small" style={{ wordBreak: "break-word" }}>{c.value}</div>
            </div>
          ))}
        </div>
        <Link href="/app/teacher/profile" className="btn btn-outline btn-sm" style={{ marginTop: 10 }}>تعديل من صفحتي العامة</Link>
      </section>
    </div>
  );
}
