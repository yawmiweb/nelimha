import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { Briefcase } from "@/components/icons";
import { FreelanceDealCard } from "@/components/FreelanceDealCard";
import { requireRoles } from "@/lib/access";
import { dealsFor } from "@/lib/freelance";
import { dealStatusAction } from "../actions";

export default async function FreelancerDealsPage() {
  const user = await requireRoles(["freelancer"], "/app/freelancer/deals");
  const deals = dealsFor("freelancer_user_id", user.id);
  return (
    <div className="page stack gap-16">
      <PageHead title="اتفاقاتي" sub="كل اتفاق مقبول، وحالته خطوة بخطوة: محجوز عند المنصة → شغال → اتسلّم → معتمد → اتحرر." actions={<Link href="/app/freelancer" className="btn btn-outline">الطلبات</Link>} />
      {deals.length === 0 ? (
        <Empty title="مفيش اتفاقات لسه" hint="لما مدرس يقبل عرض من عروضك، الاتفاق هيتفتح هنا." icon={<Briefcase size={20} />} action={<Link href="/app/freelancer" className="btn btn-primary btn-sm">شوف الطلبات المفتوحة</Link>} />
      ) : (
        <div className="stack gap-8">
          {deals.map((d: any) => <FreelanceDealCard key={d.id} deal={d} role="freelancer" action={dealStatusAction} />)}
        </div>
      )}
    </div>
  );
}
