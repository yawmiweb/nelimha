export const dynamic = "force-dynamic";
import { requireUser } from "@/lib/access";
import { AppShell } from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app");
  return <AppShell user={user}>{children}</AppShell>;
}
