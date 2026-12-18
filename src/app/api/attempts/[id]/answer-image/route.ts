import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { saveAnswerImage } from "@/lib/assessment";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  const questionId = String(form?.get("questionId") ?? "");
  if (!(file instanceof File)) return NextResponse.json({ error: "اختار صورة الإجابة" }, { status: 400 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "الملف لازم يكون صورة" }, { status: 400 });
  if (file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "حجم الصورة أكبر من 8 ميجابايت" }, { status: 400 });
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const res = saveAnswerImage(id, user.id, questionId, buf, file.name);
    return NextResponse.json(res);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "تعذر رفع الصورة" }, { status: 400 });
  }
}
