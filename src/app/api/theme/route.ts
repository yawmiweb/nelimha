import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { normalizeTheme, saveAccountTheme } from "@/lib/theme";

/** حفظ وضع العرض في الحساب نفسه (مش في المتصفح بس). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const theme = normalizeTheme(String(body?.theme ?? ""));
  saveAccountTheme(user.id, theme);
  return NextResponse.json({ ok: true, theme });
}
