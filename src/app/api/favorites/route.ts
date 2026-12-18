import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { toggleFavorite } from "@/lib/favorites";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "سجّل دخول الأول" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const courseId = String(body.courseId ?? "");
  if (!courseId) return NextResponse.json({ error: "الكورس مش محدد" }, { status: 400 });
  try {
    return NextResponse.json(toggleFavorite(user.id, courseId));
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "تعذر الحفظ" }, { status: 400 });
  }
}
