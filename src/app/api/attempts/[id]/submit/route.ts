import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { submitAttempt } from "@/lib/assessment";

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  try {
    const result = submitAttempt(id, user.id);
    return NextResponse.json({ ok: true, result, redirect: `/app/student/results/${id}` });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "تعذر التسليم" }, { status: 400 });
  }
}
