import { SubsScreens } from "../subscriptions/screens";

export const metadata = { title: "الخطط والأسعار | نِلِمّها" };

export default async function AdminPlans({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; decided?: string }> }) {
  const sp = await searchParams;
  return <SubsScreens screen="plans" sp={sp} />;
}
