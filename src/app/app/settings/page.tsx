import { SettingsScreen } from "@/components/SettingsScreen";
import { cookies } from "next/headers";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const theme = (await cookies()).get("nelimha_theme")?.value ?? "system";
  return <SettingsScreen saved={!!sp.saved} error={sp.error} theme={theme} />;
}
