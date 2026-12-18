// مسار مؤقت لمرة واحدة: بيعمل جدول إشعارات النزول. بيتشال بعد التشغيل.
import { pipeline } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TickRun() {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS release_notifications (
        id TEXT PRIMARY KEY, lecture_id TEXT NOT NULL, user_id TEXT NOT NULL,
        created_at TEXT NOT NULL, UNIQUE (lecture_id, user_id))`,
    `CREATE INDEX IF NOT EXISTS idx_relnotif_user ON release_notifications(user_id, created_at)`,
  ];
  const out: string[] = [];
  try {
    pipeline(stmts.map((sql) => ({ sql, params: [] })));
    out.push("تمام");
  } catch (e) {
    out.push("فشل: " + (e instanceof Error ? e.message : "غير معروف"));
  }
  return <pre style={{ padding: 20 }}>{out.join("\n")}</pre>;
}
