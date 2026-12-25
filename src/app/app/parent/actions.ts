"use server";
import { redirect } from "next/navigation";
import { requireRoles } from "@/lib/access";
import { get, id, nowIso, run } from "@/lib/db";
import { notify } from "@/lib/system";

export async function requestLinkAction(formData: FormData) {
  const user = await requireRoles(["parent"], "/app/parent/link");
  const phone = String(formData.get("phone") ?? "").trim();
  const student = get<any>(`SELECT u.id, u.full_name FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'student' WHERE u.phone = ?`, phone);
  if (!student) redirect(`/app/parent/link?error=${encodeURIComponent("لا يوجد طالب بهذا الرقم")}`);
  const existing = get<any>(`SELECT * FROM parent_student_links WHERE parent_user_id = ? AND student_user_id = ?`, user.id, student!.id);
  if (existing) redirect(`/app/parent/link?error=${encodeURIComponent("يوجد طلب أو ربط قائم بالفعل")}`);
  run(`INSERT INTO parent_student_links (id, parent_user_id, student_user_id, status, requested_by, created_at) VALUES (?,?,?,?,?,?)`,
    id("pl"), user.id, student!.id, "pending", "parent", nowIso());
  notify(student!.id, "link", "طلب ربط ولي أمر", `${user.full_name} يطلب ربط حسابه بحسابك.`, "/app/student");
  redirect("/app/parent/link?saved=1");
}

export async function respondLinkAction(formData: FormData) {
  const user = await requireRoles(["parent"], "/app/parent/link");
  const linkId = String(formData.get("linkId") ?? "");
  const decision = String(formData.get("decision") ?? "accept");
  const link = get<any>(`SELECT * FROM parent_student_links WHERE id = ? AND parent_user_id = ?`, linkId, user.id);
  if (!link) redirect("/app/parent/link");
  // التأكيد من صاحب الحساب نفسه: ولي الأمر مايأكدش الطلب اللي هو طلبه،
  // وإلا كان أي حد يشوف درجات أي طالب بمجرد ما يعرف رقمه.
  if (link.status !== "pending" || link.requested_by !== "student") {
    redirect(`/app/parent/link?error=${encodeURIComponent("الطلب ده مستني تأكيد الطالب نفسه من حسابه.")}`);
  }
  run(`UPDATE parent_student_links SET status = ?, decided_at = ? WHERE id = ?`, decision === "accept" ? "active" : "rejected", nowIso(), linkId);
  redirect("/app/parent/link?saved=1");
}

/**
 * ولي الأمر بيرفع إثبات تحويل لطلب ابنه. نفس منطق الطالب بالظبط
 * (كود المعاملة ما يتكررش، والطلب لازم يكون لابن مربوط بموافقة)،
 * والمدرس هو اللي بيأكد في الآخر.
 */
export async function payChildOrderAction(formData: FormData) {
  const { parentOwnsOrder } = await import("@/lib/parent-dues");
  const user = await requireRoles(["parent"], "/app/parent/dues");
  const orderId = String(formData.get("orderId") ?? "");
  const order = parentOwnsOrder(user.id, orderId);
  if (!order) redirect("/app/parent/dues");
  const back = `/app/parent/dues/${orderId}`;
  const txRefRaw = String(formData.get("transactionRef") ?? "").trim();
  if (!txRefRaw) redirect(`${back}?error=${encodeURIComponent("اكتب رقم أو كود المعاملة اللي في رسالة التحويل.")}`);
  const norm = txRefRaw.replace(/\s+/g, "").toUpperCase();
  const clash = get<any>(
    `SELECT p.id FROM payment_proofs p JOIN subscription_orders o ON o.id = p.order_id
      WHERE REPLACE(UPPER(COALESCE(p.transaction_ref,'')), ' ', '') = ? AND p.order_id <> ? LIMIT 1`, norm, orderId
  ) ?? get<any>(`SELECT id FROM wallet_topups WHERE REPLACE(UPPER(COALESCE(reference,'')), ' ', '') = ? LIMIT 1`, norm);
  if (clash) redirect(`${back}?error=${encodeURIComponent("كود المعاملة ده مستخدم قبل كده في طلب تاني.")}`);
  const { saveUpload } = await import("@/lib/media");
  const asset = await saveUpload(formData.get("proof") as File | null, { ownerId: user.id, policy: "private", courseId: order.course_id });
  if (!asset) redirect(`${back}?error=${encodeURIComponent("ارفع صورة إثبات التحويل.")}`);
  run(`INSERT INTO payment_proofs (id, order_id, asset_id, transaction_ref, note, uploaded_by, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("prf"), orderId, asset!.id, txRefRaw, "رفعه ولي الأمر", user.id, nowIso());
  run(`UPDATE subscription_orders SET status = 'proof_uploaded', updated_at = ? WHERE id = ?`, nowIso(), orderId);
  const course = get<any>(`SELECT teacher_user_id FROM courses WHERE id = ?`, order.course_id);
  if (course?.teacher_user_id) {
    notify(course.teacher_user_id, "order", "إثبات تحويل جديد", `ولي أمر رفع إثبات لطلب ${order.reference}`, "/app/teacher/orders");
  }
  redirect(`${back}?uploaded=1`);
}
