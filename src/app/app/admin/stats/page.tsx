import { requireAdminArea } from "@/lib/access";
import { StatsView } from "@/components/StatsView";
import { parsePeriod, platformStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function AdminStatsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireAdminArea("/app/admin/stats", ["admin"]);
  const sp = await searchParams;
  return <StatsView data={platformStats(parsePeriod(sp.p))} base="/app/admin/stats" />;
}
