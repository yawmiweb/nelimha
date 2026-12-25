import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getSessionLookup, getSessionUser, hasRole, Role, SessionUser } from "./auth";
import { get } from "./db";
import { accountOwnerId, adminAllowedPaths, adminMembershipOf, adminOwnerId, teacherAllowedPaths } from "./team";
import { pathAllowed } from "./specialties";

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function requireUser(next = "/app"): Promise<SessionUser> {
  // الجلسة السليمة لحساب لسه تحت المراجعة مش جلسة ملغية: صاحبها بيتودّى لشاشة طلبه.
  const look = await getSessionLookup();
  if (look.user && look.inactive) redirect("/review/pending");
  const u = look.user;
  if (!u) {
    // فيه كوكي جلسة بس مش معروف: يا إما انتهت، يا إما الحساب اتفتح في مكان تاني.
    const jar = await cookies();
    const hadCookie = Boolean(jar.get(SESSION_COOKIE)?.value);
    const msg = hadCookie
      ? "الحساب اتفتح على جهاز تاني، فالجلسة دي اتقفلت. سجّل الدخول تاني."
      : undefined;
    redirect(`/login?next=${encodeURIComponent(next)}${msg ? `&error=${encodeURIComponent(msg)}` : ""}`);
  }
  return u;
}

export async function requireRoles(roles: Role[], next = "/app"): Promise<SessionUser> {
  const u = await requireUser(next);
  // حساب من غير أي دور مالوش أي مساحة في المنصة: بيتبعت لصفحة صلاحيات واضحة،
  // مش تحويلة صامتة ولا شاشة بيضا.
  if (u.roles.length === 0) redirect("/no-access");
  if (!roles.some((r) => hasRole(u, r))) {
    // الفريلانسر ليه مساحته: سوق الشغل والعروض والاتفاقات. لو دخل صفحة مش من حقه
    // بيروح لمساحته، مش لصفحة «الدور متوقف».
    if (u.roles.some((r) => r.role === "freelancer")) redirect("/app/freelancer");
    redirect("/app?denied=1");
  }
  return u;
}

/**
 * منطقة المدرس: نفس requireRoles بس بترجع «صاحب الحساب» في user.id.
 * عضو فريق المدرس بيشتغل على حساب المدرس اللي ضافه، فكل صفحة بتستخدم user.id
 * زي ما هي وبتلاقي الحساب الصح. actorId بيفضل الشخص الحقيقي اللي عمل الحركة،
 * عشان سجل التدقيق يفضل بيقول مين اللي عملها.
 */
export type AreaUser = SessionUser & { actorId: string; is_team: boolean };

export async function requireTeacherArea(next = "/app/teacher", roles: Role[] = ["teacher", "teacher_team", "admin", "academy"]): Promise<AreaUser> {
  const user = await requireRoles(roles, next);
  // الحساب الإداري الفرعي مالوش أي مسار في منطقة المدرس: تخصصاته كلها في الإدارة.
  if (adminMembershipOf(user.id)) {
    const adminPaths = adminAllowedPaths(user) ?? [];
    if (!pathAllowed(next, adminPaths)) throw new AppError("الصفحة غير موجودة", 404);
  }
  const ownerId = accountOwnerId(user);
  return { ...user, id: ownerId, actorId: user.id, is_team: ownerId !== user.id };
}

/**
 * نطاق دور الدعم: التذاكر بس. ده بيتفرض على السيرفر في requireAdminArea،
 * مش بإخفاء لينكات من القايمة: أي صفحة أو أكشن إداري برّه النطاق بيرجع 404
 * حتى لو حد طلبها بالإيد من غير ما يكون شايف ليها لينك.
 */
export const SUPPORT_ALLOWED_PATHS = ["/app/admin/tickets"];

/** حساب دعم ومش أدمن: صلاحياته محصورة في SUPPORT_ALLOWED_PATHS. */
export function isSupportOnly(user: SessionUser): boolean {
  return user.roles.some((r) => r.role === "support") && !user.roles.some((r) => r.role === "admin");
}

/** منطقة الإدارة: الأدمن الفرعي بيتحاسب بنفسه، فالـid بيفضل بتاعه. */
export async function requireAdminArea(next = "/app/admin", roles: Role[] = ["admin"]): Promise<AreaUser> {
  // دور الدعم مالوش أي وصول للإدارة غير التذاكر: الفلوس والاشتراكات والمستخدمين ممنوعين.
  // الفحص قبل بوابة الأدوار عشان الرد يبقى 404 زي أي صفحة مش موجودة، مش تحويلة بتقول إنها موجودة.
  const pre = await requireUser(next);
  if (isSupportOnly(pre) && !pathAllowed(next, SUPPORT_ALLOWED_PATHS)) {
    notFound();
  }
  const user = await requireRoles(roles, next);
  // الحساب الإداري الفرعي: كل أكشن بيتأكد إن صفحته من تخصصاته، مش إخفاء لينك وبس.
  if (adminMembershipOf(user.id)) {
    const allowed = adminAllowedPaths(user) ?? [];
    if (!pathAllowed(next, allowed)) throw new AppError("الصفحة غير موجودة", 404);
  }
  return { ...user, id: adminOwnerId(user), actorId: user.id, is_team: adminOwnerId(user) !== user.id };
}

export interface CourseRow {
  id: string; title: string; teacher_user_id: string; academy_user_id: string | null;
  status: string; price_cents: number; pricing_type: string; subject_id: string | null;
  discount_pct: number;
  grade_level_id: string | null; education_system_id: string | null; branch_id: string | null;
  academic_year_id: string | null; description: string; slug: string | null; theme_key: string;
  cover_svg: string | null; created_at: string; published_at: string | null;
  player_skin?: string | null;
  release_all_at?: string | null;
  schedule_enabled?: number;
}

export function getCourseRow(courseId: string): CourseRow | undefined {
  return get<CourseRow>(`SELECT * FROM courses WHERE id = ?`, courseId);
}

export interface CoursePerms {
  owner: boolean; admin: boolean; academy: boolean; teamPerms: string[];
  canManage: boolean; canContent: boolean; canExams: boolean; canGrade: boolean;
  canStudents: boolean; canPayments: boolean;
}

export function coursePermissions(user: (SessionUser & { is_team?: boolean }) | null, course: CourseRow | undefined): CoursePerms {
  const none: CoursePerms = { owner: false, admin: false, academy: false, teamPerms: [], canManage: false, canContent: false, canExams: false, canGrade: false, canStudents: false, canPayments: false };
  if (!user || !course) return none;
  // الحساب الإداري الفرعي مش أدمن كامل: صلاحياته محصورة في صفحات تخصصه.
  // عضو الفريق بيوصل بـid صاحب الحساب، فبنقرا عضويته بالـactorId الحقيقي.
  const actorId = (user as any).actorId ?? user.id;
  const admin = hasRole(user, "admin") && !adminMembershipOf(actorId);
  // عضو الفريق بيوصل الصفحة بـid صاحب الحساب، فالمقارنة لوحدها كانت بتخليه «صاحب الكورس»
  // وبيشوف أزرار النشر والحذف. العلم is_team هو اللي بيفرّق.
  const teamMember = Boolean(user.is_team);
  const owner = !teamMember && course.teacher_user_id === user.id;
  const academy = false; // دور الأكاديمية اتشال، العمود باقي في البيانات للرجوع له لاحقًا
  let teamPerms: string[] = [];
  if (!owner && !academy && !admin) {
    const member = get<any>(`SELECT permissions_json, status FROM teacher_team_members WHERE teacher_user_id = ? AND user_id = ?`, course.teacher_user_id, actorId);
    if (member && member.status === "active") {
      try { teamPerms = JSON.parse(member.permissions_json); } catch { teamPerms = []; }
    }
  }
  const full = admin || owner || academy;
  return {
    owner, admin, academy, teamPerms,
    canManage: full || teamPerms.includes("content"),
    canContent: full || teamPerms.includes("content"),
    canExams: full || teamPerms.includes("exams"),
    canGrade: full || teamPerms.includes("grading"),
    canStudents: full || teamPerms.includes("students"),
    canPayments: full || teamPerms.includes("payments"),
  };
}

export function isEnrolled(userId: string | undefined, courseId: string): boolean {
  if (!userId) return false;
  const row = get<any>(
    `SELECT id, status, expires_at FROM enrollments WHERE course_id = ? AND student_user_id = ?`, courseId, userId
  );
  if (!row || row.status !== "active") return false;
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return false;
  return true;
}

export function canViewCourse(user: SessionUser | null, course: CourseRow | undefined): boolean {
  if (!user || !course) return false;
  const perms = coursePermissions(user, course);
  if (perms.canManage || perms.admin) return true;
  if (course.status !== "published") return false;
  return true;
}

export function canAccessCourseContent(user: SessionUser | null, course: CourseRow | undefined): boolean {
  if (!user || !course) return false;
  if (coursePermissions(user, course).canManage) return true;
  return isEnrolled(user.id, course.id);
}

export function assertCourseManager(user: SessionUser, course: CourseRow | undefined, perm: "content" | "exams" | "grading" | "students" | "payments" | "manage" = "manage") {
  const p = coursePermissions(user, course);
  const ok =
    perm === "manage" ? p.canManage :
    perm === "content" ? p.canContent :
    perm === "exams" ? p.canExams :
    perm === "grading" ? p.canGrade :
    perm === "students" ? p.canStudents : p.canPayments;
  if (!ok) throw new AppError("لا تملك صلاحية تنفيذ هذا الإجراء.", 403);
}

/**
 * قرارات الكورس نفسه (نشر / إلغاء نشر / إخفاء / حذف) لصاحب الكورس أو الإدارة بس.
 * عضو الفريق بصلاحية المحتوى بيضيف ويعدّل جوه الكورس، لكنه مش بيقرر يطلّعه للناس.
 */
export function assertCourseOwner(user: SessionUser, course: CourseRow | undefined) {
  const p = coursePermissions(user, course);
  if (!p.owner && !p.admin) throw new AppError("نشر الكورس وإلغاء نشره وحذفه قرار صاحب الكورس.", 403);
}

export function assertEnrolled(user: SessionUser, courseId: string) {
  if (!isEnrolled(user.id, courseId)) throw new AppError("هذا المحتوى متاح للمشتركين فقط.", 403);
}

/* ---------- ملفات ووسائط ---------- */
export interface AssetRow {
  id: string; owner_user_id: string | null; kind: string; access_policy: string;
  course_id: string | null; storage_path: string; mime: string; byte_size: number;
  original_name: string | null; page_count: number | null; parent_asset_id: string | null; created_at: string;
  /** مسار الملف في التخزين الدائم (B2). بيبقى null للملفات القديمة اللي كانت على القرص بس. */
  storage_key?: string | null;
}

export function getAsset(assetId: string): AssetRow | undefined {
  return get<AssetRow>(`SELECT * FROM media_assets WHERE id = ?`, assetId);
}

/** دعم نِلِمّها = أدمن أو سابورت. */
export function isSupportStaff(user: SessionUser | null): boolean {
  if (!user) return false;
  return user.roles.some((r) => r.role === "admin" || r.role === "support");
}

/** مين يقدر يشوف محادثة دعم: صاحبها، أو فريق الدعم، أو مدرس الكورس/المدرس. */
export function canSeeTicket(user: SessionUser | null, ticket: any): boolean {
  if (!user || !ticket) return false;
  if (isSupportStaff(user)) return true;
  if (ticket.requester_user_id === user.id) return true;
  if (ticket.scope === "teacher" && ticket.scope_id === user.id) return true;
  if (ticket.scope === "course" && ticket.scope_id) {
    const course = getCourseRow(ticket.scope_id);
    if (course && coursePermissions(user, course).canManage) return true;
  }
  return false;
}

export function canAccessAsset(user: SessionUser | null, asset: AssetRow | undefined): boolean {
  if (!asset) return false;
  if (!user) return asset.access_policy === "public";
  if (asset.access_policy === "public") return true;
  // الأدمن الأساسي بس هو اللي بيعدّي على كل الملفات؛ الحساب الإداري الفرعي بيمشي بقواعد الصلاحية العادية.
  if (hasRole(user, "admin") && !adminMembershipOf(user.id)) return true;
  if (asset.owner_user_id === user.id) return true;
  // مرفقات محادثات الدعم: أي حد شايف المحادثة يقدر يفتح المرفق.
  if (asset.access_policy === "ticket") {
    const ticket = get<any>(
      `SELECT t.* FROM ticket_attachments ta
         JOIN ticket_messages tm ON tm.id = ta.message_id
         JOIN support_tickets t ON t.id = tm.ticket_id
        WHERE ta.asset_id = ? LIMIT 1`, asset.id
    );
    if (ticket && canSeeTicket(user, ticket)) return true;
  }
  // صورة إجابة سؤال مقالي: الطالب صاحبها، والمدرس اللي بيدير كورس المحاولة، والإدارة.
  {
    const ans = get<any>(
      `SELECT a.course_id FROM student_answers sa
         JOIN assessment_attempts at ON at.id = sa.attempt_id
         JOIN assessments a ON a.id = at.assessment_id
        WHERE sa.answer_asset_id = ?
        UNION
       SELECT a.course_id FROM student_answer_images si
         JOIN assessment_attempts at ON at.id = si.attempt_id
         JOIN assessments a ON a.id = at.assessment_id
        WHERE si.asset_id = ?
        LIMIT 1`, asset.id, asset.id
    );
    if (ans?.course_id) {
      const c = getCourseRow(ans.course_id);
      if (c && coursePermissions(user, c).canManage) return true;
    }
  }
  // صورة ستوري: صاحب الستوري، وفريقه، وطلاب كورساته، الستوري نفسه بيظهر للطلاب.
  {
    const story = get<any>(`SELECT teacher_user_id FROM teacher_stories WHERE asset_id = ? LIMIT 1`, asset.id);
    if (story?.teacher_user_id) {
      if (story.teacher_user_id === user.id) return true;
      const inTeam = get<any>(
        `SELECT 1 AS ok FROM teacher_team_members WHERE teacher_user_id = ? AND user_id = ? AND status = 'active'`,
        story.teacher_user_id, user.id
      );
      if (inTeam) return true;
      const enrolled = get<any>(
        `SELECT 1 AS ok FROM enrollments e JOIN courses c ON c.id = e.course_id
          WHERE c.teacher_user_id = ? AND e.student_user_id = ? AND e.status = 'active' LIMIT 1`,
        story.teacher_user_id, user.id
      );
      if (enrolled) return true;
    }
  }
  if (asset.access_policy === "private") return false;
  const course = asset.course_id ? getCourseRow(asset.course_id) : undefined;
  if (course && coursePermissions(user, course).canManage) return true;
  if (course && isEnrolled(user.id, course.id)) return true;
  if (asset.access_policy === "question") {
    const row = get<any>(
      `SELECT 1 AS ok FROM assessment_question_pages qp
       JOIN assessment_questions q ON q.id = qp.question_id
       JOIN assessment_attempts a ON a.version_id = q.version_id
       WHERE qp.asset_id = ? AND a.student_user_id = ? LIMIT 1`, asset.id, user.id
    );
    if (row) return true;
  }
  return false;
}
