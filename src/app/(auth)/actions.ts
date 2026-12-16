"use server";
import { redirect } from "next/navigation";
import { createSession, destroySession, requestOtp, verifyOtp, verifyPassword, hashPassword, OTP_SANDBOX } from "@/lib/auth";
import { all, get, id, nowIso, run, tx } from "@/lib/db";
import { reviewState } from "@/lib/review";
import { audit, notify } from "@/lib/system";

const err = (msg: string, path: string) => `${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`;

export async function loginAction(formData: FormData) {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!identifier || !password) redirect(err("اكتب رقم الهاتف أو البريد وكلمة المرور.", "/login"));
  const row = get<any>(`SELECT * FROM users WHERE phone = ? OR email = ?`, identifier, identifier);
  if (!row || !verifyPassword(password, row.password_hash)) {
    redirect(err("بيانات الدخول غير صحيحة. جرّب مرة أخرى.", "/login" + (next ? `?next=${encodeURIComponent(next)}` : "")));
  }
  if (row.status !== "active") redirect(err("هذا الحساب موقوف. تواصل مع الدعم.", "/login"));
  await createSession(row.id);
  audit(row.id, "auth.login", "user", row.id, {});
  // فرع ما بعد الدخول: الحساب اللي لسه في المراجعة أو اترفض بيروح لشاشة حالته،
  // مش للداشبورد. الحساب المعتمد بيمشي لوجهته زي الأول.
  const state = reviewState(row.id);
  if (state.status === "rejected") redirect("/review/rejected");
  if (state.status === "pending" || state.status === "needs_info") redirect("/review/pending");
  redirect(next || "/app");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function requestOtpAction(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const next = String(formData.get("next") ?? "/app");
  const res = requestOtp(phone);
  if (!res.ok) redirect(err(res.error, `/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(next)}`));
  redirect(`/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(next)}&sent=1`);
}

export async function verifyOtpAction(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const next = String(formData.get("next") ?? "/app");
  const res = verifyOtp(phone, code);
  if (!res.ok) redirect(err(res.error, `/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(next)}`));
  const user = get<any>(`SELECT id FROM users WHERE phone = ?`, phone);
  if (user) {
    run(`UPDATE users SET phone_verified_at = ? WHERE id = ?`, nowIso(), user.id);
    audit(user.id, "auth.phone_verified", "user", user.id, { sandbox: OTP_SANDBOX });
  }
  redirect(next);
}

interface SignupInput {
  role: string; fullName: string; phone: string; email: string; password: string;
  systemId?: string; gradeId?: string; branchId?: string; subjects?: string[]; guardianPhone?: string;
  displayName?: string; specialty?: string; governorate?: string; years?: number; youtube?: string; bio?: string;
  academyName?: string; about?: string;
}

export async function signupAction(formData: FormData) {
  const role = String(formData.get("role") ?? "student");
  const back = `/signup/${role}`;
  const fullName = String(formData.get("full_name") ?? "").replace(/\s+/g, " ").trim();
  const phone = String(formData.get("phone") ?? "").replace(/[^0-9]/g, "");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("password_confirm") ?? "");
  if (!fullName || !phone || !password) redirect(err("الاسم ورقم الهاتف وكلمة المرور مطلوبة.", back));
  if (fullName.split(" ").length < 2) redirect(err("اكتب الاسم الأول واسم العائلة على الأقل.", back));
  if (passwordConfirm && passwordConfirm !== password) redirect(err("كلمة المرور وتأكيدها مش متطابقين.", back));
  const governorate = String(formData.get("governorate") ?? "").trim();
  if (role === "student") {
    if (!String(formData.get("system_id") ?? "")) redirect(err("اختار النظام التعليمي.", back));
    if (!String(formData.get("grade_id") ?? "")) redirect(err("اختار الصف.", back));
    if (!governorate) redirect(err("اختار المحافظة.", back));
  }
  if (password.length < 8) redirect(err("كلمة المرور لازم تكون ٨ أحرف على الأقل.", back));
  if (!/^01[0-9]{9}$/.test(phone)) redirect(err("رقم الهاتف لازم يكون رقم مصري صحيح (١١ رقمًا يبدأ بـ 01).", back));
  if (get<any>(`SELECT id FROM users WHERE phone = ? OR (email <> '' AND email = ?)`, phone, email)) {
    redirect(err("يوجد حساب مسجل بنفس الرقم أو البريد.", back));
  }

  const input: SignupInput = {
    role, fullName, phone, email, password,
    systemId: String(formData.get("system_id") ?? ""),
    gradeId: String(formData.get("grade_id") ?? ""),
    branchId: String(formData.get("branch_id") ?? ""),
    subjects: formData.getAll("subjects").map(String),
    guardianPhone: String(formData.get("guardian_phone") ?? ""),
    displayName: String(formData.get("display_name") ?? "").trim(),
    specialty: String(formData.get("specialty") ?? ""),
    governorate: String(formData.get("governorate") ?? ""),
    years: Number(formData.get("years") ?? 0),
    youtube: String(formData.get("youtube") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    academyName: String(formData.get("academy_name") ?? "").trim(),
    about: String(formData.get("about") ?? ""),
  };

  const userId = id("usr");
  tx(() => {
    run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, created_at) VALUES (?,?,?,?,?,?,?)`,
      userId, phone, email || null, hashPassword(password), fullName, "active", nowIso());
    const map: Record<string, string> = { student: "student", parent: "parent", teacher: "teacher", academy: "academy", freelancer: "freelancer" };
    run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?,?,?,?)`,
      userId, map[role] ?? "student", "global", null, nowIso());

    if (role === "student") {
      const year = input.systemId ? get<any>(`SELECT id FROM academic_years WHERE system_id = ? AND is_current = 1`, input.systemId) : null;
      run(`INSERT INTO student_profiles (user_id, education_system_id, academic_year_id, grade_level_id, branch_id, governorate, guardian_phone, status, submitted_at)
           VALUES (?,?,?,?,?,?,?,?,?)`,
        userId, input.systemId || null, year?.id ?? null, input.gradeId || null, input.branchId || null,
        governorate || null, input.guardianPhone || null, "pending", nowIso());
      // المواد بتتحدد من الصف والمسار، مش باختيار الطالب
      let picked: string[] = input.subjects ?? [];
      if (!picked.length) {
        const grade = input.gradeId ? get<any>(`SELECT system_id FROM grade_levels WHERE id = ?`, input.gradeId) : null;
        const sysId = grade?.system_id ?? input.systemId ?? null;
        if (sysId) picked = all<any>(`SELECT id FROM subjects WHERE system_id = ? ORDER BY sort`, sysId).map((r: any) => r.id);
      }
      for (const s of picked) run(`INSERT OR IGNORE INTO student_subjects (student_user_id, subject_id) VALUES (?,?)`, userId, s);
      const rid = id("vrq");
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, status, created_at) VALUES (?,?,?,?,?,?)`,
        rid, userId, "student", JSON.stringify({ grade: input.gradeId, branch: input.branchId, governorate }), "pending", nowIso());
      run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
        id("ah"), rid, userId, "submit", "طلب تسجيل جديد", nowIso());
    }
    if (role === "parent") {
      run(`INSERT INTO parent_profiles (user_id, relation) VALUES (?,?)`, userId, "ولي أمر");
    }
    if (role === "teacher") {
      run(`INSERT INTO teacher_profiles (user_id, display_name, headline, bio, governorate, specialty, years_experience, youtube_channel, status, theme_key, submitted_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        userId, input.displayName || fullName, "مدرس " + (input.specialty || ""), input.bio || "", input.governorate || null,
        input.specialty || null, input.years || 0, input.youtube || null, "pending", "clean", nowIso());
      const rid = id("vrq");
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, status, created_at) VALUES (?,?,?,?,?,?)`,
        rid, userId, "teacher", JSON.stringify({ specialty: input.specialty, years: input.years }), "pending", nowIso());
      run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
        id("ah"), rid, userId, "submit", "طلب انضمام مدرس", nowIso());
    }
    if (role === "freelancer") {
      const rid = id("vrq");
      const picked = formData.getAll("specialties").map(String);
      const other = String(formData.get("specialty_other") ?? "").replace(/\s+/g, " ").trim();
      if (picked.length === 0) throw new Error("اختار تخصص واحد على الأقل.");
      if (picked.includes("fs_free") && !other) throw new Error("اكتب تخصصك لما تختار فريلانسر حر.");
      run(`INSERT INTO freelancer_profiles (user_id, country, specialties_json, years_experience, bio, portfolio_url, status, submitted_at)
           VALUES (?,?,?,?,?,?,?,?)`,
        userId, String(formData.get("country") ?? "").trim(), JSON.stringify(other ? [...picked, other] : picked),
        Number(formData.get("years") ?? 0), String(formData.get("bio") ?? "").trim(),
        String(formData.get("portfolio_url") ?? "").trim(), "pending", nowIso());
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, status, created_at) VALUES (?,?,?,?,?,?)`,
        rid, userId, "freelancer", JSON.stringify({ specialties: picked, specialty_other: other || null, years: Number(formData.get("years") ?? 0), country: String(formData.get("country") ?? "") }), "pending", nowIso());
    }
    if (role === "academy") {
      run(`INSERT INTO academy_profiles (user_id, name, about, governorate, status, submitted_at) VALUES (?,?,?,?,?,?)`,
        userId, input.academyName || fullName, input.about || "", input.governorate || null, "pending", nowIso());
      const rid = id("vrq");
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, status, created_at) VALUES (?,?,?,?,?,?)`,
        rid, userId, "academy", JSON.stringify({ name: input.academyName }), "pending", nowIso());
      run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
        id("ah"), rid, userId, "submit", "طلب انضمام أكاديمية", nowIso());
    }
    notify(userId, "welcome", "أهلًا بك في نِلِمّها", "أكمل تأكيد رقم هاتفك لتفعيل حسابك.", "/verify");
    audit(userId, "auth.signup", "user", userId, { role });
  });

  requestOtp(phone);
  await createSession(userId);
  redirect(`/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(`/app/${role === "teacher" ? "teacher" : role === "academy" ? "academy" : role === "freelancer" ? "freelancer" : role}`)}&new=1`);
}

const DEMO_USERS: Record<string, string> = {
  student: "usr_student", teacher: "usr_teacher", parent: "usr_parent",
  admin: "usr_admin", academy: "usr_academy", team: "usr_team", support: "usr_support",
};

export async function demoLoginAction(formData: FormData) {
  const role = String(formData.get("role") ?? "student");
  const userId = DEMO_USERS[role];
  if (!userId) redirect("/login?error=حساب تجريبي غير معروف");
  const user = get<any>(`SELECT id, status FROM users WHERE id = ?`, userId);
  if (!user) redirect("/login?error=الحساب التجريبي غير موجود. شغّل seed البيانات أولًا.");
  await createSession(user.id);
  audit(user.id, "auth.demo_login", "user", user.id, { role });
  redirect("/app");
}
