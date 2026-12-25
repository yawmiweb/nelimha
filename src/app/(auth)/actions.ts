"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { createSession, destroySession, requestOtp, verifyOtp, verifyPassword, hashPassword, OTP_SANDBOX } from "@/lib/auth";
import { all, get, id, nowIso, run, tx } from "@/lib/db";
import { readIdDocument, saveIdDocument } from "@/lib/media";
import { USERNAME_RE, emailError, fieldError, nameError, normalizePhone, passwordError, phoneError, requiredError } from "@/lib/validate";
import { DEMO_ACCOUNTS_ENABLED } from "@/lib/flags";
import { createResetRequest } from "@/lib/password-reset";
import { reviewState } from "@/lib/review";
import { audit, notify } from "@/lib/system";

const err = async (msg: string, path: string) => {
  const { setAuthFlash } = await import("@/lib/auth-flash");
  await setAuthFlash({ error: msg });
  return path.split("?")[0];
};
// رسايل الخطأ بتتحفظ في كوكي ومبتتحطش في الـURL، فمفيش نص خطأ في شريط العنوان.
const errsUrl = async (path: string, errors: Record<string, string>, extra?: { id?: string; next?: string }) => {
  const { setAuthFlash } = await import("@/lib/auth-flash");
  await setAuthFlash({ errs: errors, ...extra });
  const base = path.split("?")[0];
  return base;
};

/* حد بسيط لمحاولات الدخول: 8 محاولات فاشلة لكل معرّف كل ربع ساعة.
   العدّاد في الذاكرة (كل حاوية ليها عدّادها)، كافي لإبطاء التخمين،
   ومش بيكشف حاجة عن الحساب لأن الرسالة واحدة. */
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILS = 8;
const loginFails = new Map<string, { count: number; first: number }>();
function loginBlocked(key: string) {
  const row = loginFails.get(key);
  if (!row) return false;
  if (Date.now() - row.first > LOGIN_WINDOW_MS) { loginFails.delete(key); return false; }
  return row.count >= LOGIN_MAX_FAILS;
}
function noteLoginFail(key: string) {
  const row = loginFails.get(key);
  if (!row || Date.now() - row.first > LOGIN_WINDOW_MS) loginFails.set(key, { count: 1, first: Date.now() });
  else row.count += 1;
}

export async function loginAction(formData: FormData) {
  const rawIdentifier = String(formData.get("identifier") ?? "").trim();
  // البريد واسم الدخول بيتسابوا زي ما هم؛ الأرقام بس هي اللي بتتظبط لصيغة 01.
  const identifier = rawIdentifier.includes("@")
    ? rawIdentifier
    : USERNAME_RE.test(rawIdentifier) && !/[0-9]{11}/.test(rawIdentifier)
      ? rawIdentifier.toLowerCase()
      : normalizePhone(rawIdentifier);
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");
  const loginErrors: Record<string, string> = {};
  const idErr = fieldError("identifier", rawIdentifier);
  if (idErr) loginErrors.identifier = idErr;
  if (!password) loginErrors.password = "اكتب كلمة المرور.";
  if (Object.keys(loginErrors).length) redirect(await errsUrl("/login", loginErrors));
  // رابط رجوع واحد بيتضاف عليه ? أو & بشكل صحيح، ومش بيفقد المعرّف اللي كتبه.
  const loginBack = () => {
    const qs = new URLSearchParams();
    if (next) qs.set("next", next);
    qs.set("id", rawIdentifier);
    return `/login?${qs.toString()}`;
  };
  if (loginBlocked(identifier)) {
    redirect(await errsUrl(loginBack(), { identifier: "محاولات دخول كتير على الحساب ده. جرّب تاني بعد ربع ساعة." }));
  }
  // الدخول بثلاث طرق: رقم الموبايل، البريد، أو اسم الدخول اللي المدرس/الإدارة بيديه للعضو.
  const row = get<any>(
    `SELECT * FROM users WHERE phone = ? OR lower(email) = lower(?) OR (username IS NOT NULL AND lower(username) = lower(?))`,
    identifier, identifier, identifier
  );
  // رسالة واحدة للرقم الغلط ولكلمة المرور الغلط: مفيش أي إشارة إذا كان الحساب موجود.
  if (!row || !verifyPassword(password, row.password_hash)) {
    noteLoginFail(identifier);
    redirect(await errsUrl(loginBack(), { identifier: "بيانات الدخول غير صحيحة. راجع البيانات وحاول مرة أخرى." }));
  }
  if (row.status !== "active" && row.status !== "pending") {
    redirect(await errsUrl(loginBack(), { identifier: "الحساب ده موقوف. تواصل مع الدعم لو محتاج مساعدة." }));
  }
  loginFails.delete(identifier);
  await createSession(row.id);
  audit(row.id, "auth.login", "user", row.id, {});
  // فرع ما بعد الدخول: الحساب اللي لسه في المراجعة أو اترفض بيروح لشاشة حالته،
  // مش للداشبورد. الحساب المعتمد بيمشي لوجهته زي الأول.
  const state = reviewState(row.id);
  if (state.status === "rejected") redirect("/review/rejected");
  if (row.status === "pending" || state.status === "pending" || state.status === "needs_info") redirect("/review/pending");
  redirect(next || "/app");
}

/* استعادة كلمة المرور: حد محاولات زي الدخول، ورد واحد في كل الحالات. */
const FORGOT_WINDOW_MS = 15 * 60 * 1000;
const FORGOT_MAX = 5;
const forgotFails = new Map<string, { count: number; first: number }>();
function forgotBlocked(key: string) {
  const row = forgotFails.get(key);
  if (!row) return false;
  if (Date.now() - row.first > FORGOT_WINDOW_MS) { forgotFails.delete(key); return false; }
  return row.count >= FORGOT_MAX;
}
function noteForgot(key: string) {
  const row = forgotFails.get(key);
  if (!row || Date.now() - row.first > FORGOT_WINDOW_MS) forgotFails.set(key, { count: 1, first: Date.now() });
  else row.count += 1;
}

export async function forgotPasswordAction(formData: FormData) {
  const raw = String(formData.get("identifier") ?? "").trim();
  // اسم الدخول بيتساب زي ما هو، والرقم بيتظبط، والبريد بيتساب.
  const normalized = raw.includes("@") ? raw : /[a-z]/i.test(raw) && USERNAME_RE.test(raw) ? raw.toLowerCase() : normalizePhone(raw);
  const idError = fieldError("identifier", raw);
  if (idError) redirect(await errsUrl("/forgot-password", { identifier: idError }));
  if (forgotBlocked(normalized)) {
    redirect(await errsUrl("/forgot-password", { identifier: "طلبات كتير على نفس البيانات. جرّب تاني بعد ربع ساعة." }));
  }
  noteForgot(normalized);
  // نفس النتيجة سواء الحساب موجود أو لأ: الصفحة بتقول إن الطلب اتسجل، مش إن الحساب موجود.
  createResetRequest(raw, normalized);
  redirect("/forgot-password?sent=1");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function requestOtpAction(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const next = String(formData.get("next") ?? "/app");
  const res = requestOtp(phone);
  if (!res.ok) redirect(await err(res.error, `/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(next)}`));
  redirect(`/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(next)}&sent=1`);
}

export async function verifyOtpAction(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const next = String(formData.get("next") ?? "/app");
  const res = verifyOtp(phone, code);
  if (!res.ok) redirect(await err(res.error, `/verify?phone=${encodeURIComponent(phone)}&next=${encodeURIComponent(next)}`));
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
  gender?: string; religion?: string; secondLanguage?: string;
  displayName?: string; specialty?: string; governorate?: string; years?: number; youtube?: string; bio?: string;
  academyName?: string; about?: string;
}

export async function signupAction(formData: FormData) {
  const role = String(formData.get("role") ?? "student");
  const back = `/signup/${role}`;
  // مساحة الفريلانسر لسه بتتبني: التسجيل مقفول من الفورم والسيرفر مع بعض.
  if (role === "freelancer") redirect(`/signup/freelancer`);
  if (role === "academy") redirect(await err("حساب الأكاديمية مش متاح دلوقتي. اختار نوع حساب تاني.", "/signup"));
  const fullName = String(formData.get("full_name") ?? "").replace(/\s+/g, " ").trim();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const guardianPhone = normalizePhone(String(formData.get("guardian_phone") ?? ""));
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("password_confirm") ?? "");
  const systemId = String(formData.get("system_id") ?? "");
  const gradeId = String(formData.get("grade_id") ?? "");
  const branchId = String(formData.get("branch_id") ?? "");
  const governorate = String(formData.get("governorate") ?? "").trim();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const specialty = String(formData.get("specialty") ?? "").trim();
  const country = String(formData.get("country") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const academyName = String(formData.get("academy_name") ?? "").trim();
  const waOptin = String(formData.get("wa_optin") ?? "") === "1";

  // نفس قواعد المتصفح بالحرف، الطلب اللي بيتخطى الواجهة بيترفض بنفس الرسائل.
  const errors: Record<string, string> = {};
  const add = (key: string, message: string | null) => { if (message && !errors[key]) errors[key] = message; };
  add("full_name", nameError(fullName));
  add("phone", phoneError(phone));
  if (role === "student") add("guardian_phone", phoneError(guardianPhone, "رقم موبايل ولي الأمر"));
  add("email", emailError(email));
  add("password", passwordError(password));
  add(
    "password_confirm",
    !passwordConfirm ? "أكد كلمة المرور." : passwordConfirm !== password ? "كلمة المرور وتأكيدها مش متطابقين." : null
  );
  if (role === "student") {
    if (!systemId) add("system_id", "اختار النظام التعليمي.");
    if (!gradeId) add("grade_id", "اختار الصف.");
    if (!governorate) add("governorate", "اختار المحافظة.");
    // نفس السلسلة بتتحقق على السيرفر: الصف لازم يتبع النظام، والشعبة تتبع الصف.
    if (systemId && gradeId) {
      const gradeRow = get<any>(`SELECT system_id FROM grade_levels WHERE id = ?`, gradeId);
      if (!gradeRow || gradeRow.system_id !== systemId) add("grade_id", "الصف المختار مش تابع للنظام التعليمي المختار.");
    }
    if (branchId) {
      const br = get<any>(`SELECT grade_level_id FROM branches WHERE id = ?`, branchId);
      if (!br || br.grade_level_id !== gradeId) add("branch_id", "الشعبة المختارة مش تابعة للصف المختار.");
    }
  } else if (branchId) {
    add("branch_id", "الشعبة بتتحدد للطالب بس.");
  }
  if (role === "teacher") {
    add("display_name", requiredError(displayName, "الاسم الظاهر للطلاب"));
    add("specialty", requiredError(specialty, "التخصص"));
  }
  if (role === "freelancer") {
    add("country", requiredError(country, "البلد"));
    add("bio", requiredError(bio, "نبذة قصيرة"));
    add("specialty", requiredError(specialty, "التخصص"));
    const other = String(formData.get("specialty_other") ?? "").trim();
    if (specialty === "fs_free" && !other) add("specialty_other", "اكتب تخصصك لما تختار فريلانسر حر.");
  }
  if (role === "academy") add("academy_name", requiredError(academyName, "اسم الأكاديمية"));
  if (Object.keys(errors).length) redirect(await errsUrl(back, errors));

  // فحص التكرار على استعلامين صريحين بدل شرط OR واحد: الطالب اللي لسه بيتسجل
  // مالوش بريد غالبًا، والشرط القديم كان بيرجّع تكرار وهمي ويمنع التسجيل.
  // الموافقة على الشروط: مربع إلزامي، ووقتها بيتحفظ مع الحساب.
  if (String(formData.get("terms") ?? "") !== "1") {
    redirect(await errsUrl(back, { terms: "لازم توافق على شروط الاستخدام وسياسة الخصوصية قبل إرسال الطلب." }));
  }
  const dupPhone = get<{ id: string }>(`SELECT id FROM users WHERE phone = ? LIMIT 1`, phone);
  const dupEmail = email ? get<{ id: string }>(`SELECT id FROM users WHERE email = ? LIMIT 1`, email) : undefined;
  if (dupPhone || dupEmail) {
    redirect(await errsUrl(back, { phone: "يوجد حساب مسجل بنفس الرقم أو البريد." }));
  }

  // مستند الهوية مطلوب في الطالب والمدرس والفريلانسر، وبيتقرا ويتفحص قبل أي كتابة.
  const needsDoc = role === "student" || role === "teacher" || role === "freelancer";
  let doc: { buf: Buffer; name: string } | null = null;
  if (needsDoc) {
    const raw = formData.get("document");
    if (!raw || typeof raw === "string" || raw.size === 0) {
      redirect(await errsUrl(back, { document: "ارفع صورة بطاقة الرقم القومي أو شهادة الميلاد." }));
    }
    let docError: string | null = null;
    try {
      doc = await readIdDocument(raw);
    } catch (e: any) {
      docError = e?.message ?? "تعذر قراءة المستند. جرّب تاني.";
    }
    if (docError || !doc) redirect(await errsUrl(back, { document: docError ?? "ارفع صورة بطاقة الرقم القومي أو شهادة الميلاد." }));
  }

  const input: SignupInput = {
    role, fullName, phone, email, password,
    systemId, gradeId, branchId,
    subjects: formData.getAll("subjects").map(String),
    guardianPhone,
    gender: String(formData.get("gender") ?? "").trim(),
    religion: String(formData.get("religion") ?? "").trim(),
    secondLanguage: String(formData.get("second_language") ?? "").trim(),
    displayName,
    specialty: role === "freelancer" ? specialty : specialty,
    governorate,
    years: Number(formData.get("years") ?? 0),
    youtube: String(formData.get("youtube") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    academyName,
    about: String(formData.get("about") ?? ""),
  };

  const userId = id("usr");
  tx(() => {
    // مفيش حساب بيتفعّل لوحده: الطالب والمدرس والفريلانسر بيبدأوا «قيد المراجعة»
    // لحد ما الإدارة تعتمد. ولي الأمر بس هو اللي بيتعمل جاهز مع ابنه.
    run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, created_at, terms_accepted_at) VALUES (?,?,?,?,?,?,?,?)`,
      userId, phone, email || null, hashPassword(password), fullName, role === "parent" ? "active" : "pending", nowIso(), nowIso());
    const map: Record<string, string> = { student: "student", parent: "parent", teacher: "teacher", academy: "academy", freelancer: "freelancer" };
    run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?,?,?,?)`,
      userId, map[role] ?? "student", "global", null, nowIso());
    // موافقة صريحة على رسايل واتساب: مفيش صف = مفيش موافقة، واللي مش موافق مش بيظهر في أي قايمة.
    if (waOptin) {
      run(`INSERT INTO wa_optins (phone, user_id, source, opted_in_at) VALUES (?,?,?,?)
           ON CONFLICT(phone) DO UPDATE SET user_id = excluded.user_id, source = excluded.source, opted_in_at = excluded.opted_in_at, opted_out_at = NULL`,
        phone, userId, "signup", nowIso());
    }

    // المستند بيتحفظ بعد إنشاء المستخدم جوه نفس المعاملة، فالملكية بتتربط بيه.
    let docAssetId: string | null = null;
    if (doc) docAssetId = saveIdDocument(doc.buf, userId, doc.name).id;

    if (role === "student") {
      const year = input.systemId ? get<any>(`SELECT id FROM academic_years WHERE system_id = ? AND is_current = 1`, input.systemId) : null;
      run(`INSERT INTO student_profiles (user_id, education_system_id, academic_year_id, grade_level_id, branch_id, governorate, guardian_phone, status, submitted_at)
           VALUES (?,?,?,?,?,?,?,?,?)`,
        userId, input.systemId || null, year?.id ?? null, input.gradeId || null, input.branchId || null,
        governorate || null, input.guardianPhone || null, "pending", nowIso());
      // الأعمدة دي بتتضاف بإجراء oneoff محمي؛ لو لسه مش موجودة التسجيل مايقفش
      try {
        run(`UPDATE student_profiles SET gender = ?, religion = ?, second_language = ? WHERE user_id = ?`,
          input.gender || null, input.religion || null, input.secondLanguage || null, userId);
      } catch {}
      // المواد بتتحدد من الصف والمسار، مش باختيار الطالب
      let picked: string[] = input.subjects ?? [];
      if (!picked.length) {
        const grade = input.gradeId ? get<any>(`SELECT system_id FROM grade_levels WHERE id = ?`, input.gradeId) : null;
        const sysId = grade?.system_id ?? input.systemId ?? null;
        if (sysId) picked = all<any>(`SELECT id FROM subjects WHERE system_id = ? ORDER BY sort`, sysId).map((r: any) => r.id);
      }
      for (const s of picked) run(`INSERT OR IGNORE INTO student_subjects (student_user_id, subject_id) VALUES (?,?)`, userId, s);
      // ولي الأمر بيتعمل تلقائي مع الطالب (استثناء وحيد من موافقة الإدارة):
      // مربوط برقم الطالب ورقم ولي الأمر، ودخوله برقم الموبايل.
      if (input.guardianPhone) {
        const gp = normalizePhone(input.guardianPhone);
        if (gp && gp !== phone) {
          const existingParent = get<any>(`SELECT id FROM users WHERE phone = ?`, gp);
          const parentId = existingParent?.id ?? id("usr");
          if (existingParent) {
            // الرقم موجود بالفعل: بنتأكد إنه عليه دور ولي أمر، ممكن يكون حساب
            // قديم أو حساب دور تاني، ومينفعش نربط حد كولي أمر من غير الدور.
            const hasRole = get<any>(`SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'parent'`, parentId);
            if (!hasRole) {
              run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?, 'global', NULL, ?)`,
                parentId, "parent", nowIso());
              run(`INSERT INTO parent_profiles (user_id, relation) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING`, parentId, "ولي أمر");
            }
          }
          if (!existingParent) {
            run(`INSERT INTO users (id, phone, full_name, password_hash, status, created_at) VALUES (?,?,?,?,?,?)`,
              parentId, gp, `ولي أمر ${fullName}`,
              hashPassword(randomBytes(18).toString("hex")), "active", nowIso());
            run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?, 'global', NULL, ?)`,
              parentId, "parent", nowIso());
            run(`INSERT INTO parent_profiles (user_id, relation) VALUES (?,?)`, parentId, "ولي أمر");
          }
          run(`INSERT INTO parent_student_links (id, parent_user_id, student_user_id, status, requested_by, note, created_at, decided_at)
               VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(parent_user_id, student_user_id) DO NOTHING`,
            id("plink"), parentId, userId, "active", "student", "رابط تلقائي وقت تسجيل الطالب", nowIso(), nowIso());
        }
      }
      const rid = id("vrq");
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, document_asset_id, status, created_at) VALUES (?,?,?,?,?,?,?)`,
        rid, userId, "student", JSON.stringify({ grade: input.gradeId, branch: input.branchId, governorate, system: input.systemId }), docAssetId, "pending", nowIso());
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
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, document_asset_id, status, created_at) VALUES (?,?,?,?,?,?,?)`,
        rid, userId, "teacher", JSON.stringify({ specialty: input.specialty, years: input.years, governorate }), docAssetId, "pending", nowIso());
      run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
        id("ah"), rid, userId, "submit", "طلب انضمام مدرس", nowIso());
    }
    if (role === "freelancer") {
      const rid = id("vrq");
      const picked = [String(formData.get("specialty") ?? "")].filter(Boolean);
      const other = String(formData.get("specialty_other") ?? "").replace(/\s+/g, " ").trim();
      run(`INSERT INTO freelancer_profiles (user_id, country, specialties_json, years_experience, bio, portfolio_url, status, submitted_at)
           VALUES (?,?,?,?,?,?,?,?)`,
        userId, String(formData.get("country") ?? "").trim(), JSON.stringify(other ? [...picked, other] : picked),
        Number(formData.get("years") ?? 0), String(formData.get("bio") ?? "").trim(),
        String(formData.get("portfolio_url") ?? "").trim(), "pending", nowIso());
      run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, document_asset_id, status, created_at) VALUES (?,?,?,?,?,?,?)`,
        rid, userId, "freelancer", JSON.stringify({ specialties: picked, specialty_other: other || null, years: Number(formData.get("years") ?? 0), country: String(formData.get("country") ?? "") }), docAssetId, "pending", nowIso());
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
    notify(userId, "welcome", "أهلًا بك في نِلِمّها", "طلبك وصل، وتقدر تتابع حالته من حسابك.", "/app");
    audit(userId, "auth.signup", "user", userId, { role });
  });

  await createSession(userId);
  // المدرس أول حاجة يشوفها هي شاشة «طلبك قيد المراجعة»، وفيها إنه يقدر يجهّز كورسه.
  if (role === "teacher" || role === "academy") redirect("/review/pending");
  redirect("/app");
}

/** المدرس اللي طلبه محتاج استكمال: بيعدّل بياناته ويبعت الطلب تاني بنفس رقم الطلب الجديد. */
export async function resubmitVerificationAction(formData: FormData) {
  const { getSessionUser } = await import("@/lib/auth");
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const profile = get<any>(`SELECT * FROM teacher_profiles WHERE user_id = ?`, user.id);
  if (!profile) redirect("/app");

  const displayName = String(formData.get("display_name") ?? "").replace(/\s+/g, " ").trim();
  const headline = String(formData.get("headline") ?? "").replace(/\s+/g, " ").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const governorate = String(formData.get("governorate") ?? "").trim();
  const specialty = String(formData.get("specialty") ?? "").trim();
  const years = Number(formData.get("years") ?? 0);
  const youtube = String(formData.get("youtube") ?? "").trim();
  const note = String(formData.get("note") ?? "").replace(/\s+/g, " ").trim();

  const nameProblem = nameError(displayName);
  if (nameProblem) redirect(await err(nameProblem, "/review/pending"));
  if (!specialty) redirect(await err("التخصص مطلوب.", "/review/pending"));

  let docAssetId: string | null = null;
  try {
    const doc = await readIdDocument(formData.get("document"));
    if (doc) docAssetId = saveIdDocument(doc.buf, user.id, doc.name).id;
  } catch (e: any) {
    redirect(await err(String(e?.message ?? "المستند مش مقروء."), "/review/pending"));
  }
  if (!docAssetId) {
    const last = get<any>(`SELECT document_asset_id FROM verification_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`, user.id);
    docAssetId = last?.document_asset_id ?? null;
  }

  const rid = id("vrq");
  tx(() => {
    run(`UPDATE teacher_profiles SET display_name = ?, headline = ?, bio = ?, governorate = ?, specialty = ?, years_experience = ?, youtube_channel = ?, status = 'pending', submitted_at = ? WHERE user_id = ?`,
      displayName, headline, bio, governorate || null, specialty, years, youtube || null, nowIso(), user.id);
    run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, document_asset_id, status, created_at) VALUES (?,?,?,?,?,?,?)`,
      rid, user.id, "teacher", JSON.stringify({ specialty, years, governorate, resubmitted: true, note: note || null }), docAssetId, "pending", nowIso());
    run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
      id("ah"), rid, user.id, "resubmit", note || "استكمال بيانات وإعادة إرسال", nowIso());
  });
  audit(user.id, "verification.resubmit", "user", user.id, { requestId: rid });
  notify(user.id, "review", "طلبك رجع للمراجعة", "وصلنا استكمال بياناتك، وهنراجعه عادةً خلال 48 ساعة.", "/review/pending");
  redirect("/review/pending?saved=1");
}

const DEMO_USERS: Record<string, string> = {
  student: "usr_student", teacher: "usr_teacher", parent: "usr_parent",
  admin: "usr_admin", academy: "usr_academy", team: "usr_team", support: "usr_support",
  adminteam: "usr_7571eccd24924ee098c9ad",
  teacherbio: "usr_teacher4",
  freelancer: "usr_fl1",
  freelancer2: "usr_fl2",
};

/** كلمة مرور الحسابات التجريبية بتيجي من إعدادات السيرفر، ومفيش نسخة مكتوبة في الكود. */
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "";

export async function demoLoginAction(formData: FormData) {
  // المفتاح مقفول: الإجراء نفسه بيرفض، مش الواجهة بس، فمفيش طريق للدخول التجريبي.
  if (!DEMO_ACCOUNTS_ENABLED) redirect("/login");
  const typed = String(formData.get("password") ?? "");
  if (!DEMO_PASSWORD) redirect("/login?error=" + encodeURIComponent("الدخول التجريبي مقفول على السيرفر ده."));
  if (typed !== DEMO_PASSWORD) {
    redirect("/login?error=" + encodeURIComponent("كلمة المرور مش صح. اكتب كلمة مرور الحساب التجريبي."));
  }
  const role = String(formData.get("role") ?? "student");
  const userId = DEMO_USERS[role];
  if (!userId) redirect("/login?error=حساب تجريبي غير معروف");
  const user = get<any>(`SELECT id, status FROM users WHERE id = ?`, userId);
  if (!user) redirect("/login?error=الحساب التجريبي غير موجود. شغّل seed البيانات أولًا.");
  await createSession(user.id);
  audit(user.id, "auth.demo_login", "user", user.id, { role });
  redirect("/app");
}
