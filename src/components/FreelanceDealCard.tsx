import { Badge, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { DEAL_ACTION, DEAL_NEXT, DEAL_STATUS } from "@/lib/freelance";
import { fmtDate } from "@/lib/format";

/** كارت الاتفاق: الحالة + الخطوة اللي جاية، وكل خطوة فورم لوحده عشان الزر يبان شغال. */
export function FreelanceDealCard({ deal, role, action, showTitle = true }: {
  deal: any; role: "teacher" | "freelancer"; action: (fd: FormData) => void | Promise<void>; showTitle?: boolean;
}) {
  const next = (DEAL_NEXT[String(deal.status)]?.[role] ?? []) as string[];
  return (
    <div className="card" style={{ padding: 12, display: "grid", gap: 8, background: "var(--surface-2, rgba(136,89,255,.04))" }}>
      <div className="row between wrap">
        <div className="row gap-8 wrap">
          {showTitle ? <b className="small">{deal.request_title}</b> : null}
          <Badge tone={deal.status === "disputed" ? "danger" : deal.status === "released" ? "success" : "info"}>
            {DEAL_STATUS[String(deal.status)] ?? String(deal.status)}
          </Badge>
        </div>
        <Price cents={Number(deal.price_cents)} />
      </div>
      <span className="xs muted">
        {role === "teacher" ? `الفريلانسر: ${deal.freelancer_name ?? "غير محدد"}` : `المدرس: ${deal.teacher_name ?? "غير محدد"}`}
        {" · "}بدأ {fmtDate(deal.created_at)}
      </span>
      {next.length ? (
        <div className="row gap-8 wrap">
          {next.map((st) => (
            <form key={st} action={action}>
              <input type="hidden" name="dealId" value={deal.id} />
              <input type="hidden" name="status" value={st} />
              <SubmitButton
                className={`btn ${st === "disputed" ? "btn-danger-soft" : st === "released" || st === "delivered" ? "btn-primary" : "btn-soft"}`}
                pendingText="…"
              >
                {DEAL_ACTION[st] ?? st}
              </SubmitButton>
            </form>
          ))}
        </div>
      ) : (
        <span className="xs muted">
          {deal.status === "released" ? "الاتفاق خلص والفلوس اتحررت للفريلانسر." : "مستني خطوة من الطرف التاني."}
        </span>
      )}
    </div>
  );
}
