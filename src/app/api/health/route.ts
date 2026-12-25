import { NextResponse } from "next/server";
import { db, get } from "@/lib/db";
import { ensureDemoCoursesBackfill } from "@/lib/boot-backfill";

export const dynamic = "force-dynamic";

// فحص سريع: هل التطبيق بيتكلم مع قاعدة البيانات المستضافة ولا مع ملف محلي؟
// مابيرجعش أي أسرار، بس الحالة والأرقام.
export async function GET() {
  let users: number | null = null;
  let announcements: number | null = null;
  let error: string | null = null;
  try {
    users = Number(get<any>(`SELECT COUNT(*) AS c FROM users`)?.c ?? 0);
    announcements = Number(get<any>(`SELECT COUNT(*) AS c FROM announcements`)?.c ?? 0);
  } catch (e: any) {
    error = String(e?.message ?? e).slice(0, 160);
  }
  // خطوة مرة واحدة في عمر قاعدة البيانات: تعبئة كورسات الديمو.
  // Render بيضرب /api/health مع كل نشر، فالخطوة بتشتغل لوحدها أول ما التطبيق يقوم.
  // العلامة في app_settings بتمنع تكرارها، وأي خطأ فيها بيتكتب ومابيأثرش على الفحص.
  try { ensureDemoCoursesBackfill(); } catch { /* الفحص مايفشلش بسببها */ }
  return NextResponse.json({
    store: db.remote ? "turso" : "local-file",
    hasUrl: Boolean(process.env.TURSO_DATABASE_URL),
    hasToken: Boolean(process.env.TURSO_AUTH_TOKEN),
    urlHost: (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://").replace(/^https:\/\//, "").split("/")[0] || null,
    enabledFlag: process.env.TURSO_ENABLED ?? null,
    users,
    announcements,
    error,
    at: new Date().toISOString(),
  });
}
