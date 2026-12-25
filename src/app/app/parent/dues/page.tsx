import Link from "next/link";
import { Empty, PageHead, Price, StatusBadge } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { parentDues } from "@/lib/parent-dues";
import { countN } from "@/lib/format";
import { Wallet } from "@/components/icons";

export const metadata = { title: "المستحقات | نِلِمّها" };

/** اللي عليه لولاده: كل اشتراك لسه متدفعش، الأكبر الأول. */
export default async function ParentDuesPage() {
  const user = await requireRoles(["parent"], "/app/parent/dues");
  const dues = parentDues(user.id);
  const byChild = new Map<string, typeof dues>();
  for (const d of dues) {
    const list = byChild.get(d.childId) ?? [];
    list.push(d);
    byChild.set(d.childId, list);
  }
  const total = dues.reduce((n, d) => n + d.amountCents, 0);
  return (
    <div className="page stack gap-16">
      <PageHead
        title="المستحقات"
        sub={dues.length ? `${countN(dues.length, "subscription")} لسه متدفعش` : "مفيش أي مبلغ مستحق دلوقتي"}
        actions={<Link href="/app/parent" className="btn btn-outline btn-sm">الأبناء</Link>}
      />
      {dues.length === 0 ? (
        <div className="card card-pad">
          <Empty title="مفيش مستحقات" hint="أي اشتراك لابنك لسه متدفعش هيظهر هنا بمبلغه وزرار الدفع." icon={<Wallet size={20} />} />
        </div>
      ) : (
        <>
          <div className="money-card">
            <div className="money-hero">
              <div className="mh-main">
                <div className="mh-label">إجمالي المستحق</div>
                <div className="mh-value"><Price cents={total} /></div>
                <p className="mh-note">ده مجموع الاشتراكات اللي لسه متدفعتش لأبنائك.</p>
              </div>
            </div>
          </div>
          {[...byChild.entries()].map(([childId, list]) => (
            <section key={childId} className="card">
              <div className="card-head">
                <h3>{list[0].childName}</h3>
                <span className="small muted"><Price cents={list.reduce((n, d) => n + d.amountCents, 0)} /></span>
              </div>
              <div className="card-body stack gap-10">
                {list.map((d) => (
                  <div key={d.orderId} className="soft-panel stack gap-8">
                    <div className="row between wrap gap-8">
                      <span className="strong small">{d.courseTitle}</span>
                      <StatusBadge value={d.status === "proof_uploaded" ? "under_review" : "awaiting_payment"} />
                    </div>
                    <div className="xs muted">{d.gives}</div>
                    <div className="row between wrap gap-8">
                      <span className="small">المطلوب <Price cents={d.amountCents} /></span>
                      <div className="row gap-8">
                        <Link href={`/courses/${d.courseId}`} className="btn btn-ghost btn-sm">تفاصيل الكورس</Link>
                        <Link href={`/app/parent/dues/${d.orderId}`} className="btn btn-primary btn-sm">ادفع</Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
