/**
 * نقطة النزول: بينده عليها مجدول خارجي مجاني كل 10 دقايق.
 * محمية بسيكرت في الهيدر (`x-release-secret`) — من غيره 401، ومن غير ما السيكرت
 * يكون متظبط في البيئة البوابة مقفولة خالص.
 */
import { NextResponse } from "next/server";
import { runReleaseTick } from "@/lib/release-tick";

export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const expected = process.env.RELEASE_TICK_SECRET ?? "";
  const got = req.headers.get("x-release-secret") ?? "";
  if (!expected || got !== expected) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = runReleaseTick();
  return NextResponse.json({ ok: !result.error, ...result });
}

export async function POST(req: Request) { return handle(req); }
export async function GET(req: Request) { return handle(req); }
