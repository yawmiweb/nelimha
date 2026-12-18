import { requireRoles } from "@/lib/access";
import { pipeline, toObjects } from "@/lib/db";

/** مسار مؤقت (أمر واحد بس): إنشاء جداول جدول النزول. بيتشال بعد التشغيل. */
export const dynamic = "force-dynamic";

const DDL = [
  `CREATE TABLE IF NOT EXISTS course_schedule_slots (id TEXT PRIMARY KEY, course_id TEXT NOT NULL, weekday INTEGER NOT NULL, time_hhmm TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_sched_course ON course_schedule_slots(course_id, weekday)`,
  `CREATE TABLE IF NOT EXISTS lecture_release_overrides (lecture_id TEXT PRIMARY KEY, release_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS platform_events (id TEXT PRIMARY KEY, day TEXT NOT NULL, title TEXT NOT NULL, note TEXT, created_by TEXT, created_at TEXT NOT NULL)`,
  `ALTER TABLE courses ADD COLUMN schedule_enabled INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE courses ADD COLUMN release_all_at TEXT`,
];

export default async function ScheduleRun() {
  await requireRoles(["admin"], "/app/admin/schedule-run");
  const results: string[] = [];
  for (const sql of DDL) {
    try {
      pipeline([{ sql, params: [] }]);
      results.push(`تمام: ${sql.slice(0, 60)}…`);
    } catch (e) {
      const msg = (e as Error).message;
      results.push(msg.includes("duplicate column") || msg.includes("already exists") ? `موجود: ${sql.slice(0, 50)}…` : `فشل: ${msg}`);
    }
  }
  const cols = toObjects(pipeline([{ sql: "PRAGMA table_info(courses)", params: [] }])[0]).map((r: any) => r.name);
  const tables = toObjects(pipeline([{ sql: "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('course_schedule_slots','lecture_release_overrides','platform_events')", params: [] }])[0]).map((r: any) => r.name);
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: "1.1rem" }}>تشغيل مخطط جدول النزول</h1>
      <ul className="small">{results.map((r, i) => <li key={i}>{r}</li>)}</ul>
      <p className="xs muted">جداول: {tables.join("، ") || "مفيش"} · أعمدة الكورس الجديدة: {["schedule_enabled", "release_all_at"].filter((c) => cols.includes(c)).join("، ") || "مفيش"}</p>
    </div>
  );
}
