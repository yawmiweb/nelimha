import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessAsset, getAsset } from "@/lib/access";
import { get } from "@/lib/db";
import { s3Enabled, getSignedUrl } from "@/lib/s3";
import { verifyMediaSignature } from "@/lib/mediaSign";

/**
 * تقديم الملفات للطالب/المدرس بعد فحص الصلاحية.
 * الترتيب: القرص المحلي (أسرع) → نسخة قاعدة البيانات (ملفات صغيرة) → التخزين الدائم.
 * التخزين الدائم خاص، فالرابط الموقّع بيتولد هنا لحظيًا وبيتحوّل لستريم للسيرفر
 * نفسه، المتصفح مايشوفش أي رابط لـBackblaze، والدعم للـRange شغال فالڤيديو
 * بيتقدّم ويتأخر عادي.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = getAsset(id);
  if (!asset) return new NextResponse("الملف غير موجود", { status: 404 });
  const user = await getSessionUser();
  if (!canAccessAsset(user, asset)) return new NextResponse("غير مصرح بالوصول لهذا الملف", { status: 403 });

  // الفيديو بيتقدّم برابط موقّع مربوط بالطالب والدرس وله وقت انتهاء.
  // صاحب الملف والإدارة ليهم استثناء عشان المعاينة من غير توقيع.
  if (asset.kind === "video" && user) {
    const privileged = asset.owner_user_id === user.id || (user.roles ?? []).some((r) => r.role === "admin");
    if (!privileged) {
      const sp = req.nextUrl.searchParams;
      const check = verifyMediaSignature(asset.id, {
        u: sp.get("u"), n: sp.get("n"), e: sp.get("e"), s: sp.get("s"),
      });
      if (!check.ok) return new NextResponse(check.reason, { status: 403 });
      if (check.userId !== user.id) return new NextResponse("الرابط مش بتاع الحساب ده", { status: 403 });
    }
  }

  const range = req.headers.get("range");
  const headers: Record<string, string> = {
    "Content-Type": asset.mime,
    "Cache-Control": "private, max-age=0, must-revalidate",
    // التحميل والفتح على المنصة الاتنين من نفس المسار: الصلاحية بتتفحص قبل
    // أي حاجة، والفرق بس في الـDisposition. التحميل مش بيفلت حد من الفحص.
    "Content-Disposition": `${req.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename="${encodeURIComponent(asset.original_name ?? asset.id)}"`,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };

  // 1) الملف على القرص المحلي
  if (fs.existsSync(asset.storage_path)) {
    const size = fs.statSync(asset.storage_path).size;
    if (range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Number(m[2]) : size - 1;
        if (start >= size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
        return new NextResponse(fs.createReadStream(asset.storage_path, { start, end }) as any, {
          status: 206,
          headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
        });
      }
    }
    return new NextResponse(fs.createReadStream(asset.storage_path) as any, {
      status: 200, headers: { ...headers, "Content-Length": String(size) },
    });
  }

  // 2) نسخة قاعدة البيانات (صور وملفات صغيرة عشان تعيش بعد إعادة النشر)
  const blob = get<{ data: Buffer }>(`SELECT data FROM media_blobs WHERE asset_id = ?`, id)?.data ?? null;
  if (blob) {
    const size = blob.length;
    if (range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Number(m[2]) : size - 1;
        if (start >= size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
        return new NextResponse(new Uint8Array(blob.subarray(start, end + 1)), {
          status: 206,
          headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
        });
      }
    }
    return new NextResponse(new Uint8Array(blob), { status: 200, headers: { ...headers, "Content-Length": String(size) } });
  }

  // 3) التخزين الدائم (B2)
  const key = asset.storage_key ?? null;
  if (key && s3Enabled) {
    const signed = getSignedUrl(key, 300);
    let upstream: Response;
    try {
      upstream = await fetch(signed, { headers: range ? { Range: range } : {}, cache: "no-store" });
    } catch {
      return new NextResponse("تعذر الوصول للملف في التخزين. جرّب تاني.", { status: 502 });
    }
    if (upstream.status === 416) {
      const cr = upstream.headers.get("content-range");
      return new NextResponse(null, { status: 416, headers: cr ? { "Content-Range": cr } : {} });
    }
    if (!upstream.ok || !upstream.body) return new NextResponse("الملف غير موجود", { status: 404 });
    const out: Record<string, string> = { ...headers };
    const contentRange = upstream.headers.get("content-range");
    const contentLength = upstream.headers.get("content-length");
    if (contentRange) out["Content-Range"] = contentRange;
    if (contentLength) out["Content-Length"] = contentLength;
    return new NextResponse(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers: out });
  }

  return new NextResponse("الملف غير موجود", { status: 404 });
}
