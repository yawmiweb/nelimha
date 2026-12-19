import Link from "next/link";
import { Badge, Empty, PageHead, Price } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { countN, fmtDate } from "@/lib/format";
import { OFFER_STATUS, myOffers } from "@/lib/freelance";

export default async function FreelancerOffersPage() {
  const user = await requireRoles(["freelancer"], "/app/freelancer/offers");
  const offers = myOffers(user.id);
  return (
    <div className="page stack gap-16">
      <PageHead title="عروضي" sub="كل عرض بعتّه وحالته. العرض اللي بيتقبل بيفتح اتفاق في صفحة اتفاقاتي." actions={<Link href="/app/freelancer" className="btn btn-outline">الطلبات</Link>} />
      {offers.length === 0 ? (
        <Empty title="مفيش عروض لسه" hint="افتح الطلبات وابعت أول عرض." action={<Link href="/app/freelancer" className="btn btn-primary">شوف الطلبات</Link>} />
      ) : (
        <div className="stack gap-8">
          {offers.map((o: any) => (
            <div key={o.id} className="card card-pad row between wrap">
              <div className="stack gap-4">
                <b className="small">{o.request_title}</b>
                <span className="xs muted">بعتّه {fmtDate(o.created_at)}{o.days ? ` · تسليم في ${countN(Number(o.days), "day")}` : ""}</span>
              </div>
              <div className="row gap-8 wrap">
                <Price cents={Number(o.price_cents)} />
                <Badge tone={o.status === "accepted" ? "success" : o.status === "rejected" ? "danger" : "info"}>
                  {OFFER_STATUS[o.status] ?? o.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
