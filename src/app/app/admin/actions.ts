"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AppError, requireAdminArea } from "@/lib/access";
import { get, id, nowIso, run, tx } from "@/lib/db";
import { audit, notify } from "@/lib/system";
import { hashPassword } from "@/lib/auth";
import { emailError, nameError, normalizePhone, passwordError, phoneError } from "@/lib/validate";
import { ADMIN_SPECIALTIES, normalizeSpecialties, specialtyLabels } from "@/lib/specialties";

export async function reviewVerificationAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/queue", ["admin"]);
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
    // الاعتماد هو اللي بيفعّل الحساب، مفيش تفعيل تلقائي في أي مسار تاني.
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
  if (wrote === 0) redirect("/app/admin/queue?error=" + encodeURIComponent("الطلب مش موجود، القرار ماتسجلش"));
  redirect("/app/admin/queue?saved=1");
}

/** تصحيح اسم حساب: الإدارة بس، الاسم لازم رباعي، وكل تعديل بيتسجل في سجل النشاط. */
export async function renameUserAction(formData: FormData) {
  const admin = await requireAdminArea("/app/admin/users", ["admin"]);
  const userId = String(formData.get("userId") ?? "");
  const target = get<any>(`SELECT id, full_name, phone FROM users WHERE id = ?`, userId);
  if (!target) throw new AppError("المستخدم غير موجود", 404);
  const back = String(formData.get("tab") ?? "students");
  const fail = (m: string) => redirect(`/app/admin/users?tab=${back}&error=` + encodeURIComponent(m));

  const name = String(formData.get("full_name") ?? "").replace(/\s+/g, " ").trim();
  const nameProblem = nameError(name);
  if (nameProblem) fail(nameProblem);

  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : target.phone;
  if (phoneRaw && phoneError(phoneRaw)) fail("رقم الموبايل مش صحيح.");

  const guardianRaw = String(formData.get("guardian_phone") ?? "").trim();
  const guardian = guardianRaw ? normalizePhone(guardianRaw) : "";
  if (guardianRaw && phoneError(guardianRaw)) fail("رقم ولي الأمر مش صحيح.");

  if (phone && phone !== target.phone) {
    const taken = get<any>(`SELECT id FROM users WHERE phone = ? AND id <> ?`, phone, userId);
    if (taken) fail("الرقم ده مستخدم في حساب تاني.");
  }

  const password = String(formData.get("password") ?? "").trim();
  if (password && passwordError(password)) fail("كلمة السر لازم تكون 8 أحرف على الأقل.");
  const activate = String(formData.get("activate") ?? "") === "1";

  run(`UPDATE users SET full_name = ?, phone = COALESCE(?, phone) WHERE id = ?`, name, phone, userId);
  if (password) run(`UPDATE users SET password_hash = ? WHERE id = ?`, hashPassword(password), userId);
  if (activate) run(`UPDATE users SET status = 'active' WHERE id = ?`, userId);
  if (guardian) {
    run(`INSERT INTO student_profiles (user_id, guardian_phone) VALUES (?, ?)
         ON CONFLICT(user_id) DO UPDATE SET guardian_phone = excluded.guardian_phone`, userId, guardian);
  }
  audit(admin.id, "user.edit", "user", userId, { from: target.full_name, to: name, phoneChanged: phone !== target.phone, passwordReset: Boolean(password), activated: activate });
  if (name !== target.full_name) {
    notify(userId, "account", "اتعدلت بياناتك", "الإدارة عدّلت بيانات حسابك. لو في حاجة غلط كلم الدعم.", "/app/settings");
  }
  revalidatePath("/app/admin/users");
  redirect(`/app/admin/users?tab=${back}&saved=1`);
}

export async function addRoleAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/users", ["admin"]);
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
  const user = await requireAdminArea("/app/admin/courses", ["admin"]);
  const courseId = String(formData.get("courseId") ?? "");
  const course = get<any>(`SELECT * FROM courses WHERE id = ?`, courseId);
  if (!course) throw new AppError("الكورس غير موجود", 404);
  const next = course.status === "published" ? "draft" : "published";
  const wrote = run(`UPDATE courses SET status = ?, published_at = COALESCE(published_at, ?) WHERE id = ?`, next, nowIso(), courseId).changes;
  audit(user.id, `course.${next}`, "course", courseId, { byAdmin: true });
  notify(course.teacher_user_id, "approval", next === "published" ? "تم نشر كورسك" : "تم إيقاف نشر كورسك", course.title, `/app/teacher/courses/${courseId}`);
  revalidatePath("/app/admin/courses");
  if (wrote === 0) redirect("/app/admin/courses?error=" + encodeURIComponent("الكورس مش موجود، مفيش تغيير اتسجل"));
  redirect("/app/admin/courses?saved=1");
}

export async function addSubjectAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/catalog", ["admin"]);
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
  const user = await requireAdminArea("/app/admin/tickets", ["admin", "support"]);
  const ticketId = String(formData.get("ticketId") ?? "");
  const status = String(formData.get("status") ?? "in_review");
  const ticket = get<any>(`SELECT * FROM support_tickets WHERE id = ?`, ticketId);
  if (!ticket) throw new AppError("التذكرة غير موجودة", 404);
  const wrote = run(`UPDATE support_tickets SET status = ?, assignee_user_id = COALESCE(assignee_user_id, ?), updated_at = ? WHERE id = ?`,
    status, user.id, nowIso(), ticketId).changes;
  notify(ticket.requester_user_id, "ticket", "تحديث على تذكرتك", `الحالة: ${status}`, `/app/support/${ticketId}`);
  audit(user.id, "ticket.status", "ticket", ticketId, { status });
  revalidatePath("/app/admin/tickets");
  if (wrote === 0) redirect("/app/admin/tickets?error=" + encodeURIComponent("التذكرة مش موجودة، الحالة ماتغيّرتش"));
  redirect("/app/admin/tickets?saved=1");
}

/* ---------- حسابات الإدارة: الأدمن بيعمل حساب إداري بتخصصات ---------- */
const ADMIN_USERNAME_RE = /^[a-z0-9._-]{3,32}$/i;

function adminTeamBack(msg?: string, ok?: string) {
  if (msg) redirect("/app/admin/team?error=" + encodeURIComponent(msg));
  redirect("/app/admin/team?saved=" + encodeURIComponent(ok ?? "1"));
}

export async function createAdminAccountAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/team", ["admin"]);
  const kindRaw = String(formData.get("kind") ?? "username");
  const kind = kindRaw === "email" ? "email" : kindRaw === "phone" ? "phone" : "username";
  const raw = String(formData.get("identifier") ?? "").trim();
  const name = String(formData.get("fullName") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const specialties = normalizeSpecialties(formData.getAll("specialties").map(String), ADMIN_SPECIALTIES);
  if (name.length < 3) adminTeamBack("اكتب اسم الحساب، 3 حروف على الأقل.");
  const pwErr = passwordError(password);
  if (pwErr) adminTeamBack(pwErr);
  if (!specialties.length) adminTeamBack("اختار تخصص واحد على الأقل للحساب.");
  let username: string | null = null;
  let email: string | null = null;
  let phone: string | null = null;
  if (kind === "email") {
    const eErr = emailError(raw);
    if (eErr) adminTeamBack(eErr);
    email = raw.toLowerCase();
  } else if (kind === "phone") {
    const pErr = phoneError(raw);
    if (pErr) adminTeamBack("رقم الموبايل مش صحيح.");
    phone = normalizePhone(raw);
  } else {
    if (!ADMIN_USERNAME_RE.test(raw)) adminTeamBack("اسم الدخول حروف إنجليزي وأرقام و . _ - بس، من 3 لـ 32 حرف.");
    username = raw.toLowerCase();
  }
  const dup = get<{ id: string }>(
    `SELECT id FROM users WHERE (username IS NOT NULL AND lower(username) = ?) OR (email IS NOT NULL AND lower(email) = ?) OR (phone IS NOT NULL AND phone = ?) LIMIT 1`,
    username ?? "__none__", email ?? "__none__", phone ?? "__none__"
  );
  if (dup) adminTeamBack("الاسم ده مستخدم بالفعل. اختار اسم دخول تاني.");
  const userId = id("usr");
  const labels = specialtyLabels(specialties, ADMIN_SPECIALTIES);
  run(`INSERT INTO users (id, phone, email, username, password_hash, full_name, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`,
    userId, phone, email, username, hashPassword(password), name, nowIso());
  run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?, 'admin', 'global', NULL, ?)
       ON CONFLICT(user_id, role, scope_type, scope_id) DO NOTHING`, userId, nowIso());
  run(`INSERT INTO admin_team_members (id, admin_user_id, user_id, role_title, permissions_json, status, created_at)
       VALUES (?,?,?,?,?, 'active', ?)
       ON CONFLICT(admin_user_id, user_id) DO UPDATE SET permissions_json = excluded.permissions_json, status = 'active'`,
    id("atm"), user.id, userId, labels.join(" · ").slice(0, 120), JSON.stringify(specialties), nowIso());
  audit(user.id, "admin.team_create", "user", userId, { username, email, phone, specialties });
  revalidatePath("/app/admin/team");
  redirect(`/app/admin/team?created=${encodeURIComponent(userId)}`);
}

export async function updateAdminSpecialtiesAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/team", ["admin"]);
  const memberId = String(formData.get("memberId") ?? "");
  const row = get<any>(`SELECT * FROM admin_team_members WHERE id = ?`, memberId);
  if (!row) adminTeamBack("الحساب مش موجود.");
  const specialties = normalizeSpecialties(formData.getAll("specialties").map(String), ADMIN_SPECIALTIES);
  if (!specialties.length) adminTeamBack("سيب تخصص واحد على الأقل.");
  run(`UPDATE admin_team_members SET permissions_json = ?, role_title = ? WHERE id = ?`,
    JSON.stringify(specialties), specialtyLabels(specialties, ADMIN_SPECIALTIES).join(" · ").slice(0, 120), memberId);
  audit(user.id, "admin.team_update", "user", row.user_id, { specialties });
  revalidatePath("/app/admin/team");
  adminTeamBack(undefined, "update");
}

export async function resetAdminPasswordAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/team", ["admin"]);
  const memberId = String(formData.get("memberId") ?? "");
  const password = String(formData.get("password") ?? "");
  const row = get<any>(`SELECT * FROM admin_team_members WHERE id = ?`, memberId);
  if (!row) adminTeamBack("الحساب مش موجود.");
  const pwErr = passwordError(password);
  if (pwErr) adminTeamBack(pwErr);
  run(`UPDATE users SET password_hash = ? WHERE id = ?`, hashPassword(password), row.user_id);
  run(`DELETE FROM sessions WHERE user_id = ?`, row.user_id);
  audit(user.id, "admin.team_password", "user", row.user_id, {});
  revalidatePath("/app/admin/team");
  adminTeamBack(undefined, "password");
}

export async function setAdminStatusAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/team", ["admin"]);
  const memberId = String(formData.get("memberId") ?? "");
  const row = get<any>(`SELECT * FROM admin_team_members WHERE id = ?`, memberId);
  if (!row) adminTeamBack("الحساب مش موجود.");
  const next = row.status === "active" ? "stopped" : "active";
  run(`UPDATE admin_team_members SET status = ? WHERE id = ?`, next, memberId);
  audit(user.id, "admin.team_status", "user", row.user_id, { status: next });
  revalidatePath("/app/admin/team");
  adminTeamBack(undefined, next === "active" ? "active" : "stopped");
}

/** تحديث حالة الحساب: يقفل الاشتراكات المنتهية ويظبط رصيد المحفظة على حركاته. */
export async function refreshAccountAction(formData: FormData) {
  const admin = await requireAdminArea("/app/admin/users", ["admin"]);
  const userId = String(formData.get("userId") ?? "");
  const tab = String(formData.get("tab") ?? "students");
  const target = get<any>(`SELECT id, full_name FROM users WHERE id = ?`, userId);
  if (!target) throw new AppError("المستخدم غير موجود", 404);

  const expired = run(
    `UPDATE subscriptions SET status = 'expired' WHERE student_user_id = ? AND status = 'active' AND ends_at IS NOT NULL AND ends_at < ?`,
    userId, nowIso()
  ).changes;
  const expiredEnrollments = run(
    `UPDATE enrollments SET status = 'expired' WHERE student_user_id = ? AND status = 'active' AND expires_at IS NOT NULL AND expires_at < ?`,
    userId, nowIso()
  ).changes;
  // الدفعة الخارجية بتتسجل للمحاسبة بس ومش بتزوّد رصيد المحفظة (الإدارة استلمت
  // الفلوس برة وفعّلت الكورس). لو الإصلاح جمعها مع الحركات، الرصيد القابل للصرف
  // هيزيد بفلوس ما دخلتش المحفظة أصلًا.
  const sum = get<any>(`SELECT COALESCE(SUM(amount_cents),0) s FROM wallet_txns WHERE user_id = ? AND status = 'posted' AND kind <> 'manual_payment'`, userId)?.s ?? 0;
  const wallet = get<any>(`SELECT balance_cents FROM wallets WHERE user_id = ?`, userId);
  let walletFixed = false;
  if (wallet && Number(wallet.balance_cents) !== Number(sum)) {
    run(`UPDATE wallets SET balance_cents = ?, updated_at = ? WHERE user_id = ?`, Number(sum), nowIso(), userId);
    walletFixed = true;
  }
  audit(admin.id, "user.refresh", "user", userId, { expiredSubscriptions: expired, expiredEnrollments, walletFixed });
  revalidatePath("/app/admin/users");
  redirect(`/app/admin/users?tab=${tab}&edit=${userId}&saved=refresh`);
}

/** تفعيل اشتراك كورس يدوي، واختياريًا تسجيل دفعة خارجية باسم الموظف. */
export async function manualEnrollAction(formData: FormData) {
  const admin = await requireAdminArea("/app/admin/users", ["admin"]);
  const userId = String(formData.get("userId") ?? "");
  const tab = String(formData.get("tab") ?? "students");
  const courseId = String(formData.get("courseId") ?? "");
  const amount = Math.round(Number(String(formData.get("amount") ?? "0").replace(/[^\d.]/g, "")) * 100);
  const note = String(formData.get("note") ?? "").trim();
  // رقم الإيصال اختياري: لو الإدارة مسجلاه، ما ينفعش يتسجل مرتين لنفس الحساب.
  const receipt = String(formData.get("receipt") ?? "").trim().replace(/\s+/g, " ");
  const fail = (m: string) => redirect(`/app/admin/users?tab=${tab}&edit=${userId}&error=` + encodeURIComponent(m));

  const student = get<any>(`SELECT id FROM users WHERE id = ?`, userId);
  if (!student) throw new AppError("المستخدم غير موجود", 404);
  const course = get<any>(`SELECT id, title, teacher_user_id FROM courses WHERE id = ?`, courseId);
  if (!course) fail("اختار الكورس الأول.");
  if (amount && (!Number.isFinite(amount) || amount <= 0)) fail("المبلغ مش صحيح.");
  if (receipt) {
    const seen = get<any>(
      `SELECT t.id, t.amount_cents, t.created_at, u.full_name FROM wallet_txns t JOIN users u ON u.id = t.user_id
        WHERE t.kind = 'manual_payment' AND t.reference = ? LIMIT 1`, receipt);
    if (seen) {
      const money = new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 0 }).format(Number(seen.amount_cents) / 100);
      fail(`رقم الإيصال «${receipt}» متسجل قبل كده${seen.full_name ? " باسم " + seen.full_name : ""} بمبلغ ${money} ج.م. مش هيتحفظ تاني، راجع الرقم أو سجّله من غير رقم إيصال.`);
    }
  }

  const now = nowIso();
  const ends = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  run(`INSERT INTO enrollments (id, course_id, student_user_id, status, source, starts_at, expires_at, created_at)
       VALUES (?,?,?, 'active', 'admin', ?,?,?)
       ON CONFLICT(course_id, student_user_id) DO UPDATE SET status = 'active', expires_at = excluded.expires_at`,
    id("enr"), courseId, userId, now, ends, now);
  run(`INSERT INTO subscriptions (id, order_id, course_id, student_user_id, status, starts_at, ends_at, created_at)
       VALUES (?, NULL, ?, ?, 'active', ?,?,?)`, id("sub"), courseId, userId, now, ends, now);
  if (amount) {
    const balance = get<any>(`SELECT balance_cents FROM wallets WHERE user_id = ?`, userId)?.balance_cents ?? 0;
    run(`INSERT INTO wallet_txns (id, user_id, kind, amount_cents, balance_after, method_key, method_label, reference, course_id, order_id, status, actor_user_id, note, created_at)
         VALUES (?,?, 'manual_payment', ?, ?, NULL, 'دفعة خارجية', ?, ?, NULL, 'posted', ?, ?, ?)`,
      id("wtx"), userId, amount, Number(balance), receipt || null, courseId, admin.id, note || "دفعة وصلت للإدارة وفعّلت الكورس يدويًا", now);
  }
  audit(admin.id, "user.manual_enroll", "user", userId, { courseId, courseTitle: course.title, amountCents: amount || null, note, receipt: receipt || null });
  notify(userId, "approval", "تم تفعيل كورسك", `فعّلت الإدارة اشتراكك في «${course.title}».`, `/app/student/courses/${courseId}`);
  revalidatePath("/app/admin/users");
  redirect(`/app/admin/users?tab=${tab}&edit=${userId}&saved=enroll`);
}
