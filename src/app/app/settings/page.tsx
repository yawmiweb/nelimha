import { SettingsScreen } from "@/components/SettingsScreen";
import { requireUser } from "@/lib/access";
import { themesAllowed } from "@/lib/themes-gate";
import { cookies } from "next/headers";
import { PALETTE_COOKIE, TEMPLATE_COOKIE, normalizePalette, normalizeTemplate } from "@/lib/appearance";
import { THEME_COOKIE, accountTheme } from "@/lib/theme";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const me = await requireUser("/app/settings");
  const canTheme = themesAllowed(me);
  const jar = await cookies();
  const theme = accountTheme(me.id) ?? jar.get(THEME_COOKIE)?.value ?? "light";
  const template = normalizeTemplate(jar.get(TEMPLATE_COOKIE)?.value);
  const palette = normalizePalette(jar.get(PALETTE_COOKIE)?.value);
  return <SettingsScreen saved={!!sp.saved} error={sp.error} theme={theme} template={template} palette={palette} canTheme={canTheme} />;
}
