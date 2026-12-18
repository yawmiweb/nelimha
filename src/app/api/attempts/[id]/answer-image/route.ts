import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { deleteAnswerImage, saveAnswerImage } from "@/lib/assessment";

/** رفع صورة إجابة. مفيش حد لعدد الصور ولا لحجم الملف من عندنا:
 *  لو المنصة رفضت حجم معين، بنرجّع رسالة عربية واضحة وقتها بس. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  const questionId = String(form?.get("questionId") ?? "");
  if (!(file instanceof File)) return NextResponse.json({ error: "اختار صورة الإجابة" }, { status: 400 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "الملف لازم يكون صورة" }, { status: 400 });
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const res = saveAnswerImage(id, user.id, questionId, buf, file.name);
    return NextResponse.json(res);
  } catch (e: any) {
    return NextResponse.json({ error: arabicUploadError(e?.message) }, { status: 400 });
  }
}

/** حذف صورة من الإجابة. */
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  const questionId = req.nextUrl.searchParams.get("questionId") ?? "";
  const assetId = req.nextUrl.searchParams.get("assetId") ?? "";
  try {
    const res = deleteAnswerImage(id, user.id, questionId, assetId);
    return NextResponse.json(res);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "مش قادر أحذف الصورة" }, { status: 400 });
  }
}

/** أي خطأ رفع بيتحوّل لعربي مفهوم، من غير أرقام حدود في الواجهة. */
function arabicUploadError(msg?: string) {
  if (!msg) return "مش قادر أستقبل الصورة دي. جرّب ترفعها تاني.";
  if (/أكبر من الحد|حجم/.test(msg)) return "الصورة كبيرة على المنصة. جرّب ترفعها بحجم أصغر أو على دفعتين.";
  if (/نوع الملف/.test(msg)) return "الملف ده مش صورة مدعومة. جرّب صورة JPG أو PNG.";
  return msg;
}
