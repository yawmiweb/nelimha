import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { markSeen } from "@/lib/announcements";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  let body: any = {};
  try { body = await req.json(); } catch { body = {}; }
  if (!body?.id) return NextResponse.json({ ok: false }, { status: 400 });
  markSeen(String(body.id), user.id);
  return NextResponse.json({ ok: true });
}
