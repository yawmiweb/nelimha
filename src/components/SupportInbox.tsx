import Link from "next/link";
import { Empty, StatusBadge } from "@/components/ui";
import { fmtRelative, ar } from "@/lib/format";
import { MessageSquare } from "@/components/icons";

/**
 * صندوق محادثات الدعم، نفس الشكل عند المدرس وعند فريق نِلِمّها:
 * مين فاتح المحادثة، آخر رسالة، كام رسالة مش مقروءة، والمحادثة مفتوحة ولا مقفولة.
 */
export function SupportInbox({
  rows, emptyTitle = "مفيش محادثات", emptyHint,
}: {
  rows: any[];
  emptyTitle?: string;
  emptyHint?: string;
}) {
  if (rows.length === 0) {
    return <div className="card"><Empty title={emptyTitle} hint={emptyHint} icon={<MessageSquare size={20} />} /></div>;
  }
  return (
    <div className="stack gap-8">
      {rows.map((t) => {
        const n = Number(t.unread ?? 0);
        const snippet = String(t.last_body ?? "").trim() || "مرفق";
        const closed = ["closed", "resolved"].includes(String(t.status));
        return (
          <Link key={t.id} href={`/app/support/${t.id}`} className={`chat-row${n > 0 ? " unread" : ""}${closed ? " closed" : ""}`}>
            <span className="chat-row-avatar"><MessageSquare size={16} /></span>
            <span className="chat-row-main">
              <span className="chat-row-top">
                <span className="small strong">{t.subject}</span>
                <span className="xs muted nowrap">{fmtRelative(t.last_at ?? t.updated_at)}</span>
              </span>
              <span className="chat-row-sub">
                <span className="xs muted nowrap">{t.requester_name ?? "طالب"}</span>
                <span className="chat-row-snippet">{snippet.length > 80 ? `${snippet.slice(0, 80)}…` : snippet}</span>
              </span>
            </span>
            <span className="chat-row-end">
              {n > 0 ? <span className="chat-unread">{ar(n)}</span> : null}
              <StatusBadge value={t.status} text={closed ? "مقفولة" : "مفتوحة"} />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
