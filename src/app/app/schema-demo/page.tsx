import { SchemaOutOfSyncError } from "@/lib/db";

/** مسار مؤقت لعرض صفحة الصيانة في المتصفح — بيتشال بعد التصوير. */
export const dynamic = "force-dynamic";

export default async function SchemaDemo() {
  throw new SchemaOutOfSyncError(["content_nodes.lock_ref", "users.is_demo"]);
}
