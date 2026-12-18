import { requireRoles } from "@/lib/access";
import { all, run, get } from "@/lib/db";

/** مسار مؤقت (أمر واحد بس): تنضيف محاولة الديمو. بيتشال بعد التشغيل. */
export const dynamic = "force-dynamic";

const ATTEMPT = "att_3737be11b49b4856b18d86";

export default async function CleanupRun() {
  await requireRoles(["admin"], "/app/admin/cleanup-run");
  const attempt = get<any>(`SELECT id, assessment_id, student_user_id FROM assessment_attempts WHERE id = ?`, ATTEMPT);
  if (!attempt) return <div className="page" style={{ maxWidth: 720 }}><h1 style={{ fontSize: "1.1rem" }}>تنضيف محاولة الديمو</h1><p className="small">المحاولة مش موجودة — مفيش حاجة اتعملت.</p></div>;
  const assets = all<any>(`SELECT answer_asset_id FROM student_answers WHERE attempt_id = ? AND answer_asset_id IS NOT NULL`, ATTEMPT).map((r) => r.answer_asset_id);
  for (const a of assets) {
    run(`DELETE FROM media_assets WHERE id = ?`, a);
    run(`DELETE FROM media_blobs WHERE asset_id = ?`, a);
  }
  run(`DELETE FROM student_answers WHERE attempt_id = ?`, ATTEMPT);
  run(`DELETE FROM assessment_attempts WHERE id = ?`, ATTEMPT);
  const left = all<any>(`SELECT attempt_no FROM assessment_attempts WHERE assessment_id = ? AND student_user_id = ? ORDER BY attempt_no`, attempt.assessment_id, attempt.student_user_id).map((r) => r.attempt_no);
  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <h1 style={{ fontSize: "1.1rem" }}>تنضيف محاولة الديمو</h1>
      <p className="small">اتشالت المحاولة {ATTEMPT} وصورها: {assets.length ? assets.join("، ") : "مفيش"}</p>
      <p className="xs muted">المحاولات الباقية: {left.join("، ") || "مفيش"}</p>
    </div>
  );
}
