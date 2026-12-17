import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";

/**
 * الخروج بيرجع لجذر الموقع بعنوان نسبي.
 * العنوان المطلق بيتحسب جوّه الحاوية على localhost، فالموقع الحقيقي مش هيوصله.
 */
export async function POST() {
  await destroySession();
  return new NextResponse(null, { status: 303, headers: { Location: "/" } });
}
