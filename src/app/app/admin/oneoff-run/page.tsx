import { requireRoles } from "@/lib/access";
import { all, run, get } from "@/lib/db";

/** مسار مؤقت (أمر واحد بس): حذف محاولة الديمو الزيادة. بيتشال بعد التشغيل. */
export const dynamic = "force-dynamic";

const ATTEMPT = "att_01f50111f87f43ee892233";

export default async function OneoffRun() {
  await requireRoles(["admin"], "/app/admin/oneoff-run");
  const attempt = get<any>(`SELECT id, assessment_id, student_user_id FROM assessment_attempts WHERE id = ?`, ATTEMPT);
  if (!attempt) return <div className="page" style={{ maxWidth: 720 }}><h1 style={{ fontSize: "1.1rem" }}>حذف محاولة ديمو</h1><p className="small">المحاولة مش موجودة — مفيش حاجة اتعملت.</p></div>;
  const before = all<any>(`SELECT attempt_no FROM assessment_attempts WHERE assessment_id = ? AND student_user_id = ? ORDER BY attempt_no`, attempt.assessment_id, attempt.student_user_id).map((r) => r.attempt_no);
  // صور الإجابة المرتبطة بالمحاولة تتشال معاها (الملف في التخزين، والسطر في الجدول)
  const assets = all<any>(`SELECT answer_asset_id FROM student_answers WHERE attempt_id = ? AND answer_asset_id IS NOT NULL`, ATTEMPT).map((r) => r.answer_asset_id);
  for (const a of assets) {
    run(`DELETE FROM media_assets WHERE id = ?`, a);
  }
  run(`DELETE FROM student_answers WHERE attempt_id = ?`, ATTEMPT);
  run(`DELETE FROM assessment_attempts WHERE id = ?`, ATTEMPT);
  const after = all<any>(`SELECT attempt_no FROM assessment_attempts WHERE assessment_id = ? AND student_user_id = ? ORDER BY attempt_no`, attempt.assessment_id, attempt.student_user_id).map((r) => r.attempt_no);
  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <h1 style={{ fontSize: "1.1rem" }}>حذف محاولة ديمو</h1>
      <p className="small">اتشالت المحاولة {ATTEMPT} ومعاها صور إجاباتها: {assets.length ? assets.join("، ") : "مفيش"}</p>
      <p className="xs muted">المحاولات قبل: {before.join("، ") || "مفيش"} · بعد: {after.join("، ") || "مفيش"}</p>
    </div>
  );
}
