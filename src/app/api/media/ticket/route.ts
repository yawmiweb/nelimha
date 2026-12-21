import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessAsset, getAsset } from "@/lib/access";
import { get } from "@/lib/db";
import { signedMediaUrl } from "@/lib/mediaSign";

/** تجديد رابط الفيديو قبل ما ينتهي، من غير ما الطالب يعمل حاجة. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const nodeId = String(req.nextUrl.searchParams.get("nodeId") ?? "");
  const node = get<any>(`SELECT id, media_asset_id FROM content_nodes WHERE id = ?`, nodeId);
  if (!node?.media_asset_id) return NextResponse.json({ ok: false }, { status: 404 });
  const asset = getAsset(String(node.media_asset_id));
  if (!asset || !canAccessAsset(user, asset)) return NextResponse.json({ ok: false }, { status: 403 });
  const { url, exp } = signedMediaUrl(asset.id, user.id, node.id);
  return NextResponse.json({ ok: true, url, exp }, { headers: { "Cache-Control": "no-store" } });
}
