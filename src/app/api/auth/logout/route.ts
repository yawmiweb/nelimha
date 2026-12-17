import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";

/** الخروج بيرجع لصفحة الموقع نفسها اللي الطلب جاي منها — مش لعنوان ثابت في الكود. */
export async function POST(req: NextRequest) {
  await destroySession();
  return NextResponse.redirect(new URL("/", req.nextUrl.origin), { status: 303 });
}
