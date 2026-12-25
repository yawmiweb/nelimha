import { SubsScreens } from "./screens";

export const metadata = { title: "الاشتراكات والتحصيل | نِلِمّها" };

export default async function AdminSubscriptions({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; decided?: string }> }) {
  const sp = await searchParams;
  return <SubsScreens screen="billing" sp={sp} />;
}
