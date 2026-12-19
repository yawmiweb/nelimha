import { PageHead, Tabs } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { agree, ar, countPhrase } from "@/lib/format";
import { SupportInbox } from "@/components/SupportInbox";
import { unreadMap } from "@/lib/support";

export const dynamic = "force-dynamic";

export default async function AdminTickets({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const sp = await searchParams;
  const f = ["open", "closed", "all"].includes(String(sp.f)) ? String(sp.f) : "open";
  const staff = await requireAdminArea("/app/admin/tickets", ["admin", "support"]);
  const demoWhere = staff.is_demo ? "AND u.is_demo = 1" : "";
  const filterWhere = f === "open" ? "AND t.status NOT IN ('closed','resolved')" : f === "closed" ? "AND t.status IN ('closed','resolved')" : "";

  const rows = all<any>(
    `SELECT t.*, u.full_name AS requester_name,
            (SELECT m.body FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_body,
            (SELECT m.created_at FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_at
       FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
      WHERE t.scope = 'platform' AND t.subject NOT LIKE 'RETENTION-CHECK%' ${demoWhere} ${filterWhere}
      ORDER BY COALESCE(last_at, t.updated_at) DESC`
  );
  const openCount = Number(get<any>(
    `SELECT COUNT(*) c FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
      WHERE t.scope = 'platform' AND t.subject NOT LIKE 'RETENTION-CHECK%' ${demoWhere} AND t.status NOT IN ('closed','resolved')`
  )?.c ?? 0);
  const closedCount = Number(get<any>(
    `SELECT COUNT(*) c FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
      WHERE t.scope = 'platform' AND t.subject NOT LIKE 'RETENTION-CHECK%' ${demoWhere} AND t.status IN ('closed','resolved')`
  )?.c ?? 0);
  const unread = unreadMap(staff.id);
  // الرقم فوق لازم يطابق اللي ظاهر في القائمة، مش كل المحادثات
  const totalUnread = rows.reduce((a, r) => a + (unread[r.id] ?? 0), 0);

  return (
    <div className="page">
      <PageHead
        title="الدعم المركزي"
        sub={totalUnread > 0 ? `${countPhrase(totalUnread, "message")} ${agree(totalUnread, { one: "جديدة", two: "جديدتان", few: "جديدة", many: "جديدة" })} من المستخدمين` : "محادثات نِلِمّها فقط، دعم المدرس منفصل"}
      />
      <Tabs
        active={f}
        items={[
          { href: "/app/admin/tickets", label: `مفتوحة (${ar(openCount)})` },
          { href: "/app/admin/tickets?f=closed", label: `الأرشيف (${ar(closedCount)})` },
        ]}
      />
      {f === "closed" ? <p className="xs muted" style={{ marginTop: 10 }}>أرشيف الإدارة، المحادثات دي مش ظاهرة للمدرس ولا للطالب.</p> : null}
      <div style={{ marginTop: 14 }}>
        <SupportInbox
          rows={rows.map((r) => ({ ...r, unread: unread[r.id] ?? 0 }))}
          emptyTitle={f === "closed" ? "الأرشيف فاضي" : "مفيش محادثات مفتوحة"}
          emptyHint="لما مستخدم يفتح محادثة مع فريق نِلِمّها، هتظهر هنا."
        />
      </div>
    </div>
  );
}
