import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** فحص سريع: فيه جلسة سارية ولا لأ. بيستخدمه فحص صفحة الدخول في المتصفح. */
export async function GET() {
  const user = await getSessionUser().catch(() => null);
  return Response.json({ in: !!user }, { headers: { "cache-control": "no-store" } });
}
