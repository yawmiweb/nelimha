import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessAsset, getAsset } from "@/lib/access";
import { get } from "@/lib/db";
import { signedMediaUrl } from "@/lib/mediaSign";
import { registerPlay } from "@/lib/play-guard";
import { randomUUID } from "node:crypto";

/** تجديد رابط الفيديو قبل ما ينتهي، من غير ما الطالب يعمل حاجة. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const nodeId = String(req.nextUrl.searchParams.get("nodeId") ?? "");
  const node = get<any>(`SELECT id, media_asset_id FROM content_nodes WHERE id = ?`, nodeId);
  if (!node?.media_asset_id) return NextResponse.json({ ok: false }, { status: 404 });
  const asset = getAsset(String(node.media_asset_id));
  if (!asset || !canAccessAsset(user, asset)) return NextResponse.json({ ok: false }, { status: 403 });
  // حد التشغيل: جهازين في نفس الوقت للدرس الواحد.
  let device = req.cookies.get("nelimha_device")?.value ?? "";
  const fresh = !device;
  if (!device) device = randomUUID();
  const guard = registerPlay(user.id, node.id, device);
  if (!guard.ok) {
    return NextResponse.json({ ok: false, error: guard.error }, { status: 409, headers: { "Cache-Control": "no-store" } });
  }
  const { url, exp } = signedMediaUrl(asset.id, user.id, node.id);
  const res = NextResponse.json({ ok: true, url, exp }, { headers: { "Cache-Control": "no-store" } });
  if (fresh) {
    res.cookies.set("nelimha_device", device, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  }
  return res;
}
