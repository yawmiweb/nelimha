import { requireRoles } from "@/lib/access";
import { StatsView } from "@/components/StatsView";
import { parsePeriod, teacherStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function TeacherStatsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/stats");
  const sp = await searchParams;
  return <StatsView data={teacherStats(user.id, parsePeriod(sp.p))} base="/app/teacher/stats" />;
}
