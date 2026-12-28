import { Headphones } from "@/components/icons";
import Link from "next/link";
import { PageHead, Tabs, Empty } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { agree, countPhrase, latinDigits } from "@/lib/format";
import { SupportInbox } from "@/components/SupportInbox";
import { unreadMap } from "@/lib/support";

export const dynamic = "force-dynamic";

export default async function TeacherSupport({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const sp = await searchParams;
  // المحادثات المقفولة مش بتظهر للمدرس، بتروح لأرشيف الإدارة بس.
  const f = "open";
  const user = await requireTeacherArea("/app/teacher/support", ["teacher", "teacher_team"]);
  const scopeWhere = `((t.scope = 'teacher' AND t.scope_id = ?) OR (t.scope = 'course' AND t.scope_id IN (SELECT id FROM courses WHERE teacher_user_id = ?)))`;
  const filterWhere = "AND t.status NOT IN ('closed','resolved')";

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
        sub={openCount > 0 ? `${countPhrase(openCount, "ticket")} ${agree(openCount, { one: "مفتوحة", two: "مفتوحتان", few: "مفتوحة", many: "مفتوحة" })} من طلابك${totalUnread > 0 ? ` · ${countPhrase(totalUnread, "message")} غير مقروءة` : ""}` : "أسئلة طلابك في كورساتك، منفصلة عن دعم نِلِمّها"}
        actions={<Link href="/app/support" className="btn btn-outline btn-sm">تواصل مع دعم نِلِمّها</Link>}
      />
      <p className="xs muted">المحادثات المغلقة تُزال من هنا، وتحفظها الإدارة في أرشيفها.</p>
      <div style={{ marginTop: 14 }}>
        <SupportInbox
          rows={rows.map((r) => ({ ...r, unread: unread[r.id] ?? 0 }))}
          emptyTitle="مفيش أسئلة لسه"
          emptyHint="لما طالب يفتح محادثة معاك أو يسأل في كورس، هتلاقيها هنا."
        />
      </div>

      <section className="card card-pad" style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: "1rem" }}>وسائل دعمك الظاهرة للطلاب</h3>
        <div className="stack gap-8" style={{ marginTop: 8 }}>
          {channels.length === 0 ? <Empty icon={<Headphones size={22} />} title="مفيش وسائل تواصل مضافة" hint="ضيفها من صفحتك العامة عشان الطلاب يوصلوك برة المنصة كمان." /> : channels.map((c) => (
            <div key={c.id} className="row between gap-8" style={{ padding: "6px 2px", borderBottom: "1px solid var(--line)" }}>
              <span className="small muted">{c.label}</span>
              <span className="small strong" style={{ wordBreak: "break-word", textAlign: "start" }}>{latinDigits(c.value)}</span>
            </div>
          ))}
        </div>
        <Link href="/app/teacher/profile" className="btn btn-outline btn-sm" style={{ marginTop: 10 }}>تعديل من صفحتي العامة</Link>
      </section>
    </div>
  );
}
