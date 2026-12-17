import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { objectKey, presignPut, storageReady } from "@/lib/storage";

/**
 * بيرجّع رابط رفع مباشر للمستضيف (PUT) — الملف ما بيعدّيش على السيرفر بتاعنا
 * خالص، فمفيش حد للحجم ومفيش ضياع مع إعادة النشر. للمدرس والإدارة بس.
 */
export async function POST(req: NextRequest) {
  if (!storageReady()) return NextResponse.json({ error: "التخزين مش مضبوط على السيرفر بعد." }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "لازم تسجيل الدخول." }, { status: 401 });
  const staff = ["teacher", "teacher_team", "admin", "academy"].some((r) => hasRole(user, r as any));
  if (!staff) return NextResponse.json({ error: "الرفع للمدرسين والإدارة بس." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const name = String(body?.name ?? "file");
  const type = String(body?.type ?? "application/octet-stream");
  const key = objectKey(name);
  const signed = presignPut(key, type);
  if (!signed) return NextResponse.json({ error: "التخزين مش مضبوط على السيرفر بعد." }, { status: 503 });
  return NextResponse.json({ ...signed, key });
}
