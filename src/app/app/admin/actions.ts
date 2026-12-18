"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AppError, requireRoles } from "@/lib/access";
import { get, id, nowIso, run, tx } from "@/lib/db";
import { audit, notify } from "@/lib/system";

export async function reviewVerificationAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/queue");
  const requestId = String(formData.get("requestId") ?? "");
  const decision = String(formData.get("decision") ?? "approved");
  const note = String(formData.get("note") ?? "");
  const req = get<any>(`SELECT * FROM verification_requests WHERE id = ?`, requestId);
  if (!req) throw new AppError("الطلب غير موجود", 404);
  let wrote = 0;
  tx(() => {
    wrote = run(`UPDATE verification_requests SET status = ?, reviewer_id = ?, decision_note = ?, decided_at = ? WHERE id = ?`,
      decision, user.id, note || null, nowIso(), requestId).changes;
    run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
      id("ah"), requestId, user.id, decision, note, nowIso());
    // الاعتماد هو اللي بيفعّل الحساب — مفيش تفعيل تلقائي في أي مسار تاني.
    if (decision === "approved") {
      run(`UPDATE users SET status = 'active' WHERE id = ?`, req.user_id);
    }
    if (req.kind === "student") {
      run(`UPDATE student_profiles SET status = ?, reviewed_at = ?, reviewed_by = ?, decision_note = ? WHERE user_id = ?`,
        decision, nowIso(), user.id, note || null, req.user_id);
    } else if (req.kind === "teacher") {
      run(`UPDATE teacher_profiles SET status = ?, reviewed_at = ?, reviewed_by = ?, decision_note = ?, is_verified = ? WHERE user_id = ?`,
        decision, nowIso(), user.id, note || null, decision === "approved" ? 1 : 0, req.user_id);
    } else if (req.kind === "academy") {
      run(`UPDATE academy_profiles SET status = ?, reviewed_at = ?, reviewed_by = ?, decision_note = ? WHERE user_id = ?`,
        decision, nowIso(), user.id, note || null, req.user_id);
    }
  });
  const titles: Record<string, string> = {
    approved: "تم اعتماد حسابك", rejected: "تم رفض طلبك", needs_info: "طلبك يحتاج استكمال بيانات",
  };
  notify(req.user_id, "approval", titles[decision] ?? "تحديث على طلبك", note || "راجع لوحة حسابك.", "/app");
  audit(user.id, `verification.${decision}`, "verification_request", requestId, { kind: req.kind });
  revalidatePath("/app/admin/queue");
  // قرار على طلب مش موجود = مفيش صف اتغيّر؛ بنقولها بدل «اتحفظ».
  if (wrote === 0) redirect("/app/admin/queue?error=" + encodeURIComponent("الطلب مش موجود — القرار ماتسجلش"));
  redirect("/app/admin/queue?saved=1");
}

export async function addRoleAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/users");
  const userId = String(formData.get("userId") ?? "");
  const role = String(formData.get("role") ?? "");
  const target = get<any>(`SELECT id, full_name FROM users WHERE id = ?`, userId);
  if (!target) throw new AppError("المستخدم غير موجود", 404);
  const valid = ["student", "parent", "teacher", "teacher_team", "freelancer", "admin", "support"];
  if (!valid.includes(role)) throw new AppError("دور غير صالح", 400);
  const granted = run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?, 'global', NULL, ?)
       ON CONFLICT(user_id, role, scope_type, scope_id) DO NOTHING`, userId, role, nowIso()).changes;
  audit(user.id, "role.grant", "user", userId, { role });
  notify(userId, "approval", "تم منحك دورًا جديدًا", `أضافت الإدارة دور «${role}» لحسابك.`, "/app");
  revalidatePath("/app/admin/users");
  // دور موجود بالفعل = مفيش صف اتضاف؛ بنقولها بصراحة بدل «اتحفظ».
  if (granted === 0) redirect("/app/admin/users?error=" + encodeURIComponent("الدور موجود بالفعل عند المستخدم"));
  redirect("/app/admin/users?saved=1");
}

export async function toggleCourseStatusAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/courses");
  const courseId = String(formData.get("courseId") ?? "");
  const course = get<any>(`SELECT * FROM courses WHERE id = ?`, courseId);
  if (!course) throw new AppError("الكورس غير موجود", 404);
  const next = course.status === "published" ? "draft" : "published";
  const wrote = run(`UPDATE courses SET status = ?, published_at = COALESCE(published_at, ?) WHERE id = ?`, next, nowIso(), courseId).changes;
  audit(user.id, `course.${next}`, "course", courseId, { byAdmin: true });
  notify(course.teacher_user_id, "approval", next === "published" ? "تم نشر كورسك" : "تم إيقاف نشر كورسك", course.title, `/app/teacher/courses/${courseId}`);
  revalidatePath("/app/admin/courses");
  if (wrote === 0) redirect("/app/admin/courses?error=" + encodeURIComponent("الكورس مش موجود — مفيش تغيير اتسجل"));
  redirect("/app/admin/courses?saved=1");
}

export async function addSubjectAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/catalog");
  const systemId = String(formData.get("systemId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name || !systemId) redirect("/app/admin/catalog?error=" + encodeURIComponent("اكتب اسم المادة واختار النظام"));
  run(`INSERT INTO subjects (id, system_id, name_ar, code, sort) VALUES (?,?,?,?,?)`,
    id("sub"), systemId, name, name.slice(0, 12), (get<any>(`SELECT MAX(sort) s FROM subjects WHERE system_id = ?`, systemId)?.s ?? 0) + 1);
  audit(user.id, "catalog.add_subject", "subject", systemId, { name });
  revalidatePath("/app/admin/catalog");
  redirect("/app/admin/catalog?saved=1");
}

export async function updateTicketStatusAction(formData: FormData) {
  const user = await requireRoles(["admin", "support"], "/app/admin/tickets");
  const ticketId = String(formData.get("ticketId") ?? "");
  const status = String(formData.get("status") ?? "in_review");
  const ticket = get<any>(`SELECT * FROM support_tickets WHERE id = ?`, ticketId);
  if (!ticket) throw new AppError("التذكرة غير موجودة", 404);
  const wrote = run(`UPDATE support_tickets SET status = ?, assignee_user_id = COALESCE(assignee_user_id, ?), updated_at = ? WHERE id = ?`,
    status, user.id, nowIso(), ticketId).changes;
  notify(ticket.requester_user_id, "ticket", "تحديث على تذكرتك", `الحالة: ${status}`, `/app/support/${ticketId}`);
  audit(user.id, "ticket.status", "ticket", ticketId, { status });
  revalidatePath("/app/admin/tickets");
  if (wrote === 0) redirect("/app/admin/tickets?error=" + encodeURIComponent("التذكرة مش موجودة — الحالة ماتغيّرتش"));
  redirect("/app/admin/tickets?saved=1");
}
