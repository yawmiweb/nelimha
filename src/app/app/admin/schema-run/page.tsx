import { requireRoles } from "@/lib/access";
import { pipeline, run, toObjects } from "@/lib/db";

/** مسار مؤقت (أمر واحد بس): إنشاء جدول المفضلة. بيتشال بعد التشغيل. */
export const dynamic = "force-dynamic";

export default async function SchemaRun() {
  await requireRoles(["admin"], "/app/admin/schema-run");
  const before = toObjects(pipeline([{ sql: "SELECT name FROM sqlite_master WHERE type='table' AND name='student_favorites'", params: [] }])[0]).length;
  let result = "الجدول موجود بالفعل — مفيش تغيير";
  if (!before) {
    try {
      run(`CREATE TABLE IF NOT EXISTS student_favorites (user_id TEXT NOT NULL, course_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, course_id))`);
      result = "اتعمل جدول المفضلة";
    } catch (e) {
      result = `فشل: ${(e as Error).message}`;
    }
  }
  const after = toObjects(pipeline([{ sql: "SELECT name FROM sqlite_master WHERE type='table' AND name='student_favorites'", params: [] }])[0]).length;
  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <h1 style={{ fontSize: "1.1rem" }}>تشغيل أمر مخطط واحد</h1>
      <p className="small">{result}</p>
      <p className="xs muted">الجدول قبل: {before ? "موجود" : "مش موجود"} · بعد: {after ? "موجود" : "مش موجود"}</p>
    </div>
  );
}
