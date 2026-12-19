import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessAsset, getAsset } from "@/lib/access";
import { ensureLocalFile, UPLOAD_DIR } from "@/lib/media";

/**
 * صفحة PDF كصورة، مولّدة بالسيرفر بـ poppler (نفس المحرك اللي كل قارئ PDF بيستخدمه).
 *
 * ليه؟ pdf.js بيرسم الجليفات اللي جوه الملف بنفسه، وبعض ملفات العربية المتولّدة من
 * Chromium بتطلع عنده حروفها مقلوبة ومقطّعة. poppler بيرسم نفس الملف صح، فبنعرض
 * صورته — يعني اللي الطالب بيشوفه هو بالحرف نفس اللي أي قارئ PDF بيشوفه،
 * والقلم والتظليل بيرسموا فوق الصورة بإحداثيات نسبة.
 *
 * الصلاحية بتتفحص زي مسار الملفات بالظبط: مفيش صورة صفحة من غير حق الوصول للأصل.
 * والصور بتتخزن في الكاش على القرص بعد أول توليد.
 */
const DPI = 110;

function renderPage(assetId: string, sourcePath: string, page: number): string {
  const dir = path.join(UPLOAD_DIR, "renders", `${assetId}-pages`);
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `p-${page}-${DPI}.png`);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return out;
  execFileSync("pdftoppm", ["-r", String(DPI), "-f", String(page), "-l", String(page), "-png", "-singlefile", sourcePath, out.replace(/\.png$/, "")], { stdio: "ignore" });
  if (!fs.existsSync(out)) throw new Error("render failed");
  return out;
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string; page: string }> }) {
  const { id, page: rawPage } = await ctx.params;
  const asset = getAsset(id);
  if (!asset) return new NextResponse("الملف غير موجود", { status: 404 });
  const user = await getSessionUser();
  if (!canAccessAsset(user, asset)) return new NextResponse("غير مصرح بالوصول لهذا الملف", { status: 403 });
  if (!String(asset.mime).includes("pdf")) return new NextResponse("الملف مش PDF", { status: 400 });

  const sourcePath = ensureLocalFile(asset);
  if (!fs.existsSync(sourcePath)) return new NextResponse("الملف مش موجود على السيرفر", { status: 404 });

  if (rawPage === "info") {
    let pages = 0;
    try {
      const txt = execFileSync("pdfinfo", [sourcePath], { encoding: "utf8" });
      pages = Number((txt.match(/^Pages:\s+(\d+)/m) ?? [])[1] ?? 0);
    } catch {}
    return NextResponse.json({ pages }, { headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
  }

  const page = Math.max(1, Number(rawPage) || 1);
  try {
    const file = renderPage(asset.id, sourcePath, page);
    const buf = fs.readFileSync(file);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(buf.byteLength),
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("مش قادر أجهّز صفحة الملف", { status: 500 });
  }
}
