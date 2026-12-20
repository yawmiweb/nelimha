"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, AppError, getCourseRow, isEnrolled, canSeeTicket } from "@/lib/access";
import { trySaveUpload } from "@/lib/media";
import { canReachTeacher, counterpartIds } from "@/lib/support";
import { all, get, id, nowIso, run } from "@/lib/db";
import { startAttempt } from "@/lib/assessment";
import { notify } from "@/lib/system";
import { supportText } from "@/lib/support-content";
import { firstNameOnly } from "@/lib/profile-extras";
import { audit } from "@/lib/system";

export async function startAttemptAction(formData: FormData) {
  const user = await requireUser("/app/student");
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const assessment = get<any>(`SELECT * FROM assessments WHERE id = ?`, assessmentId);
  if (!assessment) redirect("/app/student");
  if (!isEnrolled(user.id, assessment.course_id)) redirect(`/app/student/subscribe/${assessment.course_id}`);
  let attemptId = "";
  try {
    attemptId = startAttempt(user.id, assessmentId).id;
  } catch (e: any) {
    redirect(`/app/student/assessments/${assessmentId}?error=${encodeURIComponent(e.message ?? "تعذر بدء المحاولة")}`);
  }
  redirect(`/app/student/attempts/${attemptId}`);
}

/**
 * تأكيد الطالب لطلب ربط ولي أمر. التأكيد من صاحب الحساب نفسه، ولي الأمر
 * اللي طلب مايقدرش يأكد طلبه، وإلا كان أي حد يشوف درجات أي طالب برقمه.
 */
export async function respondParentLinkAction(formData: FormData) {
  const user = await requireUser("/app/student");
  const linkId = String(formData.get("linkId") ?? "");
  const decision = String(formData.get("decision") ?? "accept");
  const link = get<any>(
    `SELECT * FROM parent_student_links WHERE id = ? AND student_user_id = ? AND requested_by = 'parent'
       AND (status = 'pending' OR (status = 'active' AND decided_at IS NULL))`,
    linkId, user.id
  );
  if (!link) redirect("/app/student");
  run(`UPDATE parent_student_links SET status = ?, decided_at = ? WHERE id = ?`,
    decision === "accept" ? "active" : "rejected", nowIso(), linkId);
  notify(link.parent_user_id, "link",
    decision === "accept" ? "تم تأكيد ربط ولي الأمر" : "الطالب رفض طلب الربط",
    `${user.full_name} ${decision === "accept" ? "أكّد" : "رفض"} طلب ربط حسابه بحسابك.`, "/app/parent/link");
  redirect("/app/student?saved=1");
}

export async function submitAppealAction(formData: FormData) {
  const user = await requireUser("/app/student");
  const attemptId = String(formData.get("attemptId") ?? "");
  const questionId = String(formData.get("questionId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!body) redirect(`/app/student/results/${attemptId}?error=${encodeURIComponent("اكتب سبب الاعتراض")}`);
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ? AND student_user_id = ?`, attemptId, user.id);
  if (!attempt) throw new AppError("المحاولة غير موجودة", 404);
  run(`INSERT INTO assessment_appeals (id, attempt_id, question_id, student_user_id, body, status, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("apl"), attemptId, questionId || null, user.id, body, "open", nowIso());
  const assessment = get<any>(`SELECT a.*, c.teacher_user_id FROM assessments a JOIN courses c ON c.id = a.course_id WHERE a.id = ?`, attempt.assessment_id);
  if (assessment?.teacher_user_id) {
    notify(assessment.teacher_user_id, "appeal", "اعتراض جديد على تصحيح", `«${assessment.title}»، ${user.full_name}`, `/app/teacher/assessments/${assessment.id}/attempts`);
  }
  revalidatePath(`/app/student/results/${attemptId}`);
  redirect(`/app/student/results/${attemptId}?appeal=1`);
}

export async function createOrderAction(formData: FormData) {
  const user = await requireUser("/app/student");
  const courseId = String(formData.get("courseId") ?? "");
  const methodId = String(formData.get("methodId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const course = getCourseRow(courseId);
  if (!course || course.status !== "published") redirect("/courses");
  if (isEnrolled(user.id, courseId)) redirect(`/app/student/courses/${courseId}`);
  const profile = get<any>(`SELECT status FROM student_profiles WHERE user_id = ?`, user.id);
  if (profile && profile.status !== "approved") redirect(`/app/student?error=${encodeURIComponent("حسابك قيد المراجعة، لا يمكن إنشاء طلب اشتراك الآن.")}`);
  const method = get<any>(`SELECT * FROM teacher_payment_methods WHERE id = ? AND teacher_user_id = ?`, methodId, course.teacher_user_id);
  if (!method) redirect(`/app/student/subscribe/${courseId}?error=${encodeURIComponent("اختر طريقة دفع متاحة")}`);
  const existing = get<any>(
    `SELECT * FROM subscription_orders WHERE course_id = ? AND student_user_id = ? AND status IN ('awaiting_payment','proof_uploaded','under_review')`,
    courseId, user.id
  );
  if (existing) redirect(`/app/student/orders/${existing.id}`);
  const orderId = id("ord");
  const reference = `NLM-${Math.floor(1000 + Math.random() * 9000)}`;
  run(`INSERT INTO subscription_orders (id, course_id, student_user_id, payment_method_id, amount_cents, status, reference, student_note, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    orderId, courseId, user.id, methodId, course.price_cents, "awaiting_payment", reference, note || null, nowIso(), nowIso());
  notify(course.teacher_user_id, "order", "طلب اشتراك جديد", `${user.full_name}، ${course.title} (${reference})`, "/app/teacher/orders");
  redirect(`/app/student/orders/${orderId}`);
}

export async function uploadProofAction(formData: FormData) {
  const user = await requireUser("/app/student");
  const orderId = String(formData.get("orderId") ?? "");
  const order = get<any>(`SELECT * FROM subscription_orders WHERE id = ? AND student_user_id = ?`, orderId, user.id);
  if (!order) throw new AppError("الطلب غير موجود", 404);
  if (["confirmed", "cancelled"].includes(order.status)) redirect(`/app/student/orders/${orderId}`);
  const txRefRaw = String(formData.get("transactionRef") ?? "").trim();
  if (!txRefRaw) redirect(`/app/student/orders/${orderId}?error=${encodeURIComponent("اكتب رقم أو كود المعاملة اللي في رسالة التحويل")}`);
  // كود المعاملة ما يتكررش على أكتر من اشتراك، بنقارن من غير مسافات وحروف كبيرة.
  const norm = txRefRaw.replace(/\s+/g, "").toUpperCase();
  const clash = get<any>(
    `SELECT p.id, o.reference FROM payment_proofs p JOIN subscription_orders o ON o.id = p.order_id
      WHERE REPLACE(UPPER(COALESCE(p.transaction_ref,'')), ' ', '') = ? AND p.order_id <> ? LIMIT 1`, norm, orderId
  ) ?? get<any>(
    `SELECT id, reference FROM wallet_topups WHERE REPLACE(UPPER(COALESCE(reference,'')), ' ', '') = ? LIMIT 1`, norm
  );
  if (clash) redirect(`/app/student/orders/${orderId}?error=${encodeURIComponent("كود المعاملة ده مستخدم قبل كده في طلب تاني. راجع رسالة التحويل.")}`);
  const { saveUpload } = await import("@/lib/media");
  const asset = await saveUpload(formData.get("proof") as File | null, { ownerId: user.id, policy: "private", courseId: order.course_id });
  if (!asset) redirect(`/app/student/orders/${orderId}?error=${encodeURIComponent("ارفع صورة إثبات التحويل")}`);
  run(`INSERT INTO payment_proofs (id, order_id, asset_id, transaction_ref, note, uploaded_by, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("prf"), orderId, asset!.id, txRefRaw, String(formData.get("note") ?? ""), user.id, nowIso());
  run(`UPDATE subscription_orders SET status = 'proof_uploaded', updated_at = ? WHERE id = ?`, nowIso(), orderId);
  const course = getCourseRow(order.course_id);
  notify(course!.teacher_user_id, "order", "إثبات تحويل جديد", `${user.full_name} رفع إثبات لطلب ${order.reference}`, "/app/teacher/orders");
  revalidatePath(`/app/student/orders/${orderId}`);
  redirect(`/app/student/orders/${orderId}?uploaded=1`);
}

/** مرفقات المحادثة: صور وتسجيلات صوت. بتتحفظ على التخزين الدائم وبتتربط بالرسالة. */
async function saveTicketAttachments(ticketId: string, messageId: string, userId: string, formData: FormData) {
  const files = formData.getAll("attachments").filter((f): f is File => typeof f !== "string" && f.size > 0).slice(0, 3);
  let saved = 0;
  for (const f of files) {
    const isVoice = /^voice-/i.test(f.name) || f.type.startsWith("audio/");
    const { asset } = await trySaveUpload(f, { ownerId: userId, policy: "ticket", originalName: f.name, kindHint: isVoice ? "audio" : undefined });
    if (!asset) continue;
    run(`INSERT INTO ticket_attachments (id, message_id, asset_id) VALUES (?,?,?)`, id("tatt"), messageId, asset.id);
    saved += 1;
  }
  return saved;
}

export async function createTicketAction(formData: FormData) {
  const user = await requireUser("/app");
  // نموذج واحد بيختار الجهة: «platform» أو «teacher:<id>». وفي نفس الوقت بنقبل
  // الشكل القديم (scope + scopeId) لأن فورم صفحة الكورس لسه بيستخدمه.
  const target = String(formData.get("target") ?? "");
  let scope: string;
  let scopeId: string | null;
  if (target === "platform") {
    scope = "platform";
    scopeId = null;
  } else if (target.startsWith("teacher:")) {
    scope = "teacher";
    scopeId = target.slice("teacher:".length) || null;
  } else {
    const rawScope = String(formData.get("scope") ?? "platform");
    scope = ["platform", "teacher", "course"].includes(rawScope) ? rawScope : "platform";
    scopeId = String(formData.get("scopeId") ?? "") || null;
  }
  if (scope !== "platform" && !scopeId) redirect(`/app/support?error=${encodeURIComponent("التذكرة محتاجة كورس أو مدرس محدد")}`);
  // مفيش تذكرة لمدرس مش مرتبط بيك (طالب مشترك أو ولي أمر طالب مشترك).
  if (scope === "teacher" && scopeId && !canReachTeacher(user.id, scopeId)) {
    redirect(`/app/support?error=${encodeURIComponent("المدرس ده مش مرتبط بحسابك")}`);
  }
  const category = String(formData.get("category") ?? "عام");
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const hasFiles = formData.getAll("attachments").some((f) => typeof f !== "string" && f.size > 0);
  if (!subject || (!body && !hasFiles)) redirect(`/app/support?error=${encodeURIComponent("اكتب موضوع المحادثة ورسالتها")}`);
  const ticketId = id("tkt");
  run(`INSERT INTO support_tickets (id, scope, scope_id, requester_user_id, category, subject, priority, status, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ticketId, scope, scope === "platform" ? null : scopeId, user.id, category, subject, "normal", "new", nowIso(), nowIso());
  const messageId = id("tmsg");
  run(`INSERT INTO ticket_messages (id, ticket_id, author_user_id, body, is_staff, created_at) VALUES (?,?,?,?,0,?)`,
    messageId, ticketId, user.id, body, nowIso());
  await saveTicketAttachments(ticketId, messageId, user.id, formData);
  // رد تلقائي واحد بس في أول المحادثة، نصه من إعدادات الدعم في الداتابيز.
  if (scope === "platform") {
    run(`INSERT INTO ticket_messages (id, ticket_id, author_user_id, body, is_staff, created_at) VALUES (?,?,NULL,?,1,?)`,
      id("tmsg"), ticketId, supportText("auto_reply"), nowIso());
  }
  if (scope === "platform") {
    all<any>(`SELECT user_id FROM user_roles WHERE role IN ('support','admin')`).forEach((s) => notify(s.user_id, "ticket", "محادثة دعم جديدة", subject, "/app/admin/tickets"));
  } else if (scope === "teacher" && scopeId) {
    notify(scopeId, "ticket", "محادثة دعم جديدة", subject, "/app/teacher/support");
  } else if (scope === "course" && scopeId) {
    const course = get<any>(`SELECT teacher_user_id, title FROM courses WHERE id = ?`, scopeId);
    if (course) notify(course.teacher_user_id, "ticket", `سؤال جديد في ${course.title}`, subject, `/app/teacher/courses/${scopeId}`);
  }
  redirect(`/app/support/${ticketId}`);
}

export async function replyTicketAction(formData: FormData) {
  const user = await requireUser("/app");
  const ticketId = String(formData.get("ticketId") ?? "");
  const ticket = get<any>(`SELECT * FROM support_tickets WHERE id = ?`, ticketId);
  if (!ticket) throw new AppError("المحادثة غير موجودة", 404);
  if (!canSeeTicket(user, ticket)) throw new AppError("غير مصرح", 403);
  const body = String(formData.get("body") ?? "").trim();
  const hasFiles = formData.getAll("attachments").some((f) => typeof f !== "string" && f.size > 0);
  if (!body && !hasFiles) redirect(`/app/support/${ticketId}`);
  const isStaff = user.id !== ticket.requester_user_id;
  const messageId = id("tmsg");
  run(`INSERT INTO ticket_messages (id, ticket_id, author_user_id, body, is_staff, created_at) VALUES (?,?,?,?,?,?)`,
    messageId, ticketId, user.id, body, isStaff ? 1 : 0, nowIso());
  await saveTicketAttachments(ticketId, messageId, user.id, formData);
  run(`UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?`, isStaff ? "waiting_user" : "in_review", nowIso(), ticketId);
  const preview = body ? body.slice(0, 120) : "مرفق جديد";
  if (isStaff) {
    notify(ticket.requester_user_id, "ticket", "رد جديد على محادثتك", preview, `/app/support/${ticketId}`);
  } else {
    counterpartIds(ticket).filter((uid) => uid !== user.id).forEach((uid) =>
      notify(uid, "ticket", `رسالة جديدة في: ${ticket.subject}`, preview, ticket.scope === "platform" ? "/app/admin/tickets" : "/app/teacher/support"));
  }
  revalidatePath(`/app/support/${ticketId}`);
  redirect(`/app/support/${ticketId}`);
}

export async function setTicketStatusAction(formData: FormData) {
  const user = await requireUser("/app");
  const ticketId = String(formData.get("ticketId") ?? "");
  const status = String(formData.get("status") ?? "");
  const ticket = get<any>(`SELECT * FROM support_tickets WHERE id = ?`, ticketId);
  if (!ticket) throw new AppError("المحادثة غير موجودة", 404);
  if (!canSeeTicket(user, ticket)) throw new AppError("غير مصرح", 403);
  if (!["closed", "in_review"].includes(status)) redirect(`/app/support/${ticketId}`);
  run(`UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?`, status, nowIso(), ticketId);
  // قفل المحادثة وفتحها بيتسجل، عشان مين قفل إيه وامتى يبقى معروف.
  audit(user.id, "ticket.status", "ticket", ticketId, { status });
  revalidatePath(`/app/support/${ticketId}`);
  redirect(`/app/support/${ticketId}`);
}

export async function markNotificationsReadAction() {
  const user = await requireUser("/app");
  run(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`, nowIso(), user.id);
  revalidatePath("/app/notifications");
}

export async function saveNotificationPrefsAction(formData: FormData) {
  const user = await requireUser("/app");
  for (const t of ["result", "order", "ticket", "appeal", "reminder"]) {
    const enabled = formData.get(`pref_${t}`) ? 1 : 0;
    run(`INSERT INTO notification_preferences (user_id, type, channel, enabled) VALUES (?,?,?,?)
         ON CONFLICT(user_id, type, channel) DO UPDATE SET enabled = excluded.enabled`, user.id, t, "in_app", enabled);
  }
  revalidatePath("/app/student/settings");
  redirect("/app/student/settings?saved=1");
}

export async function markNodeCompleteAction(formData: FormData) {
  const user = await requireUser();
  const courseId = String(formData.get("courseId") ?? "");
  const nodeId = String(formData.get("nodeId") ?? "");
  const folderId = String(formData.get("folderId") ?? "");
  const node = get<any>(`SELECT id FROM content_nodes WHERE id = ? AND course_id = ?`, nodeId, courseId);
  if (node) {
    run(`INSERT OR IGNORE INTO content_node_completions (id, user_id, node_id, completed_at) VALUES (?,?,?,?)`,
      id("cnc"), user.id, nodeId, nowIso());
  }
  revalidatePath(`/app/student/courses/${courseId}/content`);
  redirect(`/app/student/courses/${courseId}/node/${nodeId}`);
}

/** حفظ مكان التوقف في الفيديو لكل طالب. */
export async function saveNodePositionAction(courseId: string, nodeId: string, seconds: number) {
  const user = await requireUser();
  const node = get<any>(`SELECT id FROM content_nodes WHERE id = ? AND course_id = ?`, nodeId, courseId);
  if (!node) return;
  run(`INSERT INTO content_node_positions (id, user_id, node_id, seconds, updated_at) VALUES (?,?,?,?,?)
       ON CONFLICT (user_id, node_id) DO UPDATE SET seconds = excluded.seconds, updated_at = excluded.updated_at`,
    id("cnp"), user.id, nodeId, Math.max(0, Math.floor(seconds || 0)), nowIso());
}

/* ---------- متابعة المدرس وتقييم الكورس ---------- */

export async function toggleFollowTeacherAction(formData: FormData) {
  const teacherId = String(formData.get("teacherId") ?? "");
  const back = String(formData.get("back") ?? "/");
  const user = await requireUser(`/teachers/${teacherId}`);
  if (!teacherId || teacherId === user.id) redirect(back);
  const existing = get<any>(`SELECT id FROM teacher_follows WHERE user_id = ? AND teacher_user_id = ?`, user.id, teacherId);
  if (existing) run(`DELETE FROM teacher_follows WHERE id = ?`, existing.id);
  else run(`INSERT INTO teacher_follows (id, user_id, teacher_user_id, created_at) VALUES (?,?,?,?)`,
    id("flw"), user.id, teacherId, nowIso());
  revalidatePath(`/teachers/${teacherId}`);
  redirect(back);
}

export async function rateCourseAction(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const back = String(formData.get("back") ?? "/app/student");
  const user = await requireUser(back);
  const stars = Number(formData.get("stars") ?? 0);
  const course = get<any>(`SELECT id, teacher_user_id FROM courses WHERE id = ?`, courseId);
  if (!course) redirect(back);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    redirect(`${back}?rateError=${encodeURIComponent("اختار من نجمة لخمس نجوم.")}`);
  }
  // تقييم واحد لكل طالب لكل كورس، ومش بيتعدل بعد كده.
  const existing = get<any>(`SELECT id FROM teacher_ratings WHERE course_id = ? AND student_user_id = ?`, courseId, user.id);
  if (existing) redirect(back);
  const done = get<any>(
    `SELECT COUNT(*) AS c FROM content_completions cc
     JOIN content_items ci ON ci.id = cc.content_item_id
     JOIN lecture_sections ls ON ls.id = ci.section_id
     JOIN lectures l ON l.id = ls.lecture_id
     JOIN course_units cu ON cu.id = l.unit_id
     WHERE cu.course_id = ? AND cc.user_id = ? AND cc.completed_at IS NOT NULL`,
    courseId, user.id
  );
  if (Number(done?.c ?? 0) === 0) {
    redirect(`${back}?rateError=${encodeURIComponent("التقييم بيفتح بعد ما تخلّص عنصر واحد من الكورس.")}`);
  }
  const me = get<any>(`SELECT full_name FROM users WHERE id = ?`, user.id);
  run(`INSERT INTO teacher_ratings (id, teacher_user_id, course_id, student_user_id, stars, display_name, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("rat"), course.teacher_user_id, courseId, user.id, stars, firstNameOnly(me?.full_name ?? ""), nowIso());
  audit(user.id, "rating.create", "course", courseId, { stars });
  revalidatePath(back);
  revalidatePath(`/teachers/${course.teacher_user_id}`);
  redirect(back);
}
