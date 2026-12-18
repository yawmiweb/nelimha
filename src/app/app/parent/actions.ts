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
