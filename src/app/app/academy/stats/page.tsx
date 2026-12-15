import { requireRoles } from "@/lib/access";
import { StatsView } from "@/components/StatsView";
import { parsePeriod, academyStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function AcademyStatsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const user = await requireRoles(["academy"], "/app/academy/stats");
  const sp = await searchParams;
  return <StatsView data={academyStats(user.id, parsePeriod(sp.p))} base="/app/academy/stats" />;
}
