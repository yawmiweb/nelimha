import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { saveAnswer, saveWrittenAnswer } from "@/lib/assessment";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  try {
    const questionId = String(body.questionId ?? "");
    const res = typeof body.text === "string"
      ? saveWrittenAnswer(id, user.id, questionId, body.text, typeof body.typedAt === "string" ? body.typedAt : null)
      : saveAnswer(id, user.id, questionId, Array.isArray(body.selected) ? body.selected.map(String) : []);
    return NextResponse.json(res);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "تعذر الحفظ" }, { status: 400 });
  }
}
