import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { get, id, nowIso, run } from "@/lib/db";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const itemId = String(body.itemId ?? "");
  const positionSec = Number(body.positionSec ?? 0);
  const complete = Boolean(body.complete);
  const item = get<any>(`SELECT * FROM content_items WHERE id = ?`, itemId);
  if (!item) return NextResponse.json({ ok: false, error: "عنصر غير موجود" }, { status: 404 });
  const existing = get<any>(`SELECT id FROM content_completions WHERE user_id = ? AND content_item_id = ?`, user.id, itemId);
  if (existing) {
    run(`UPDATE content_completions SET position_sec = MAX(position_sec, ?)${complete ? ", completed_at = ?" : ""} WHERE id = ?`,
      ...(complete ? [positionSec, nowIso(), existing.id] : [positionSec, existing.id]));
  } else {
    run(`INSERT INTO content_completions (id, user_id, content_item_id, kind, position_sec, completed_at) VALUES (?,?,?,?,?,?)`,
      id("cmp"), user.id, itemId, complete ? "complete" : "view", positionSec, nowIso());
  }
  return NextResponse.json({ ok: true });
}
