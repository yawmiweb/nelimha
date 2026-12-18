import { requireRoles } from "@/lib/access";
import { pipeline, toObjects } from "@/lib/db";

/** مسار مؤقت (قراءة + أمر واحد بس): إضافة عمود صورة إجابة المقالي. بيتشال بعد التشغيل. */
export const dynamic = "force-dynamic";

export default async function SchemaRun() {
  await requireRoles(["admin"], "/app/admin/schema-run");
  const before = toObjects(pipeline([{ sql: "SELECT * FROM pragma_table_info('student_answers')", params: [] }])[0])
    .map((c: any) => String(c.name));
  let result = "العمود موجود بالفعل — مفيش تغيير";
  if (!before.includes("answer_asset_id")) {
    try {
      pipeline([{ sql: "ALTER TABLE student_answers ADD COLUMN answer_asset_id TEXT", params: [] }]);
      result = "اتضاف عمود صورة الإجابة";
    } catch (e) {
      result = `فشل: ${(e as Error).message}`;
    }
  }
  const after = toObjects(pipeline([{ sql: "SELECT * FROM pragma_table_info('student_answers')", params: [] }])[0])
    .map((c: any) => String(c.name));
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: "1.1rem" }}>تشغيل أمر مخطط واحد</h1>
      <p className="small">{result}</p>
      <p className="xs muted">أعمدة student_answers قبل: {before.join(" · ")}</p>
      <p className="xs muted">أعمدة student_answers بعد: {after.join(" · ")}</p>
    </div>
  );
}
