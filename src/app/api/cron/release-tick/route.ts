/**
 * نقطة النزول: بينده عليها مجدول خارجي مجاني كل 10 دقايق.
 * محمية بسيكرت في الهيدر (`x-release-secret`) — من غيره 401، ومن غير ما السيكرت
 * يكون متظبط في البيئة البوابة مقفولة خالص.
 */
import { NextResponse } from "next/server";
import { runReleaseTick } from "@/lib/release-tick";
import { PROVIDER_LABELS, dailyProviderCheck } from "@/lib/provider-price";
import { all } from "@/lib/db";
import { notify } from "@/lib/system";
import { runScheduledMessages } from "@/lib/wa-scheduled-runner";


export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const expected = process.env.RELEASE_TICK_SECRET ?? "";
  const got = req.headers.get("x-release-secret") ?? "";
  if (!expected || got !== expected) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = runReleaseTick();
  // الرسايل المجدولة بتخرج من هنا — من غير ما المدرس يفتح أي صفحة.
  let scheduled: any = null;
  try { scheduled = await runScheduledMessages(); } catch (e: any) { scheduled = { error: String(e?.message ?? e) }; }
  // فحص أسعار المزودين مرة في اليوم: بيسجل الفرق وبيبعت تنبيه للأدمن — ومابيغيّرش أي سعر.
  let prices: any[] = [];
  try { prices = await dailyProviderCheck(); } catch { prices = []; }
  const changed = prices.filter((p) => p && !p.skipped && Number(p.diff ?? 0) !== 0);
  if (changed.length) {
    const admins = all<any>(`SELECT user_id FROM user_roles WHERE role = 'admin'`).map((r: any) => r.user_id);
    for (const p of changed) {
      const label = PROVIDER_LABELS[p.key as keyof typeof PROVIDER_LABELS] ?? p.key;
      for (const adminId of admins) {
        notify(adminId, "system", `سعر ${label} اتغير عند المزود`,
          `الفرق ${Math.abs(Number(p.diff)) / 100} ${p.currency === "USD" ? "دولار" : p.currency === "EUR" ? "يورو" : "ج.م"} — راجع صفحة السعر: ${p.url ?? "مفيش لينك"}. مفيش تغيير تلقائي لحد ما تعتمد.`,
          "/app/admin/subscriptions");
      }
    }
  }
  return NextResponse.json({ ok: !result.error, ...result, scheduled, prices });
}

export async function POST(req: Request) { return handle(req); }
export async function GET(req: Request) { return handle(req); }
