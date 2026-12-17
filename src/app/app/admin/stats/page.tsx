import { requireRoles } from "@/lib/access";
import { StatsView } from "@/components/StatsView";
import { parsePeriod, platformStats } from "@/lib/stats";
import { prefetchPage } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminStatsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireRoles(["admin"], "/app/admin/stats");
  const sp = await searchParams;
  // استعلامات الصفحة كلها في رحلة واحدة، والحساب زي ما هو بالحرف
  const data = prefetchPage(() => platformStats(parsePeriod(sp.p)));
  return <StatsView data={data} base="/app/admin/stats" />;
}
