import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessAsset, getAsset } from "@/lib/access";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = getAsset(id);
  if (!asset) return new NextResponse("الملف غير موجود", { status: 404 });
  const user = await getSessionUser();
  if (!canAccessAsset(user, asset)) return new NextResponse("غير مصرح بالوصول لهذا الملف", { status: 403 });
  if (!fs.existsSync(asset.storage_path)) return new NextResponse("الملف غير متاح على الخادم", { status: 410 });

  const stat = fs.statSync(asset.storage_path);
  const range = req.headers.get("range");
  const headers: Record<string, string> = {
    "Content-Type": asset.mime,
    "Cache-Control": "private, max-age=0, must-revalidate",
    "Content-Disposition": `inline; filename="${encodeURIComponent(asset.original_name ?? asset.id)}"`,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Number(m[2]) : stat.size - 1;
      if (start >= stat.size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
      const stream = fs.createReadStream(asset.storage_path, { start, end });
      return new NextResponse(stream as any, {
        status: 206,
        headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) },
      });
    }
  }
  const stream = fs.createReadStream(asset.storage_path);
  return new NextResponse(stream as any, { status: 200, headers: { ...headers, "Content-Length": String(stat.size) } });
}
