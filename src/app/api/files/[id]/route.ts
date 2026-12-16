import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessAsset, getAsset } from "@/lib/access";
import { get } from "@/lib/db";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = getAsset(id);
  if (!asset) return new NextResponse("الملف غير موجود", { status: 404 });
  const user = await getSessionUser();
  if (!canAccessAsset(user, asset)) return new NextResponse("غير مصرح بالوصول لهذا الملف", { status: 403 });
  // لو الملف مش على القرص (إعادة نشر على استضافة بلا قرص ثابت) بنقراه من قاعدة البيانات.
  const blob = fs.existsSync(asset.storage_path) ? null : get<{ data: Buffer }>(`SELECT data FROM media_blobs WHERE asset_id = ?`, id)?.data ?? null;
  if (!fs.existsSync(asset.storage_path) && !blob) return new NextResponse("الملف غير متاح على الخادم", { status: 410 });

  const size = blob ? blob.length : fs.statSync(asset.storage_path).size;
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
      const end = m[2] ? Number(m[2]) : size - 1;
      if (start >= size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      const body = blob ? new Uint8Array(blob.subarray(start, end + 1)) : (fs.createReadStream(asset.storage_path, { start, end }) as any);
      return new NextResponse(body, {
        status: 206,
        headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
      });
    }
  }
  const full = blob ? new Uint8Array(blob) : (fs.createReadStream(asset.storage_path) as any);
  return new NextResponse(full, { status: 200, headers: { ...headers, "Content-Length": String(size) } });
}
