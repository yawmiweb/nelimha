import { SettingsScreen } from "@/components/SettingsScreen";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  return <SettingsScreen saved={!!sp.saved} error={sp.error} />;
}
