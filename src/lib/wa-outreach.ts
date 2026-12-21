/** قوائم المستلمين والقوالب الجاهزة لصفحة «الرسايل» عند المدرس. */
import { all, get, id, nowIso, run } from "./db";
import { optinFor } from "./whatsapp-store";
import { withFooter, type SupportContact } from "./send-channel";

export type Recipient = { userId: string; name: string; phone: string; courseTitle: string };

export type AudienceDef = { key: string; label: string; hint: string; level?: "pro" };

/**
 * القوايم: الأربعة الأولى في كل المستويات، والباقي بيفتح في مستوى الاحتراف.
 * أي قايمة مقفولة مابتظهرش في الاختيار أصلًا، بتظهر كسطر «متاح في الاحتراف»
 * عشان المدرس يعرف إن فيه حاجة أكبر، من غير زرار ميت.
 */
export const AUDIENCES: AudienceDef[] = [
  { key: "course", label: "طلاب كورس", hint: "كل الطلاب المشتركين في كورس واحد." },
  { key: "paid", label: "اللي دفعوا", hint: "اللي اشتراكهم اتأكد في الكورسات." },
  { key: "unpaid", label: "اللي ما دفعوش", hint: "مشتركين من غير دفعة مؤكدة." },
  { key: "guardians", label: "أولياء الأمور", hint: "أولياء الأمور المرتبطين بالطلاب." },
  { key: "low_scores", label: "أداؤهم ضعيف", hint: "متوسط درجاتهم في الامتحانات أقل من 50 من 100.", level: "pro" },
  { key: "inactive", label: "ما فتحوش المنصة", hint: "ما فتحوش أي محتوى في آخر 7 أيام.", level: "pro" },
  { key: "missing_homework", label: "ما سلّموش الواجب", hint: "عندهم واجب منشور ومسلّموهوش.", level: "pro" },
];

export const MESSAGE_TEMPLATES: { key: string; label: string; body: string; level?: "plus" }[] = [
  { key: "lecture", label: "محاضرة جديدة نزلت", body: "أهلاً {{student_name}}، محاضرة جديدة نزلت في {{course_name}}. افتح المنصة وشوفها." },
  { key: "reminder", label: "تذكير بحصة", body: "تذكير يا {{student_name}}: حصتك في {{course_name}} قربت. متنساش الميعاد." },
  { key: "homework", label: "الواجب", body: "{{student_name}}، الواجب الجديد في {{course_name}} متاح على المنصة. سلّمه قبل الميعاد." },
  { key: "results", label: "نتيجة الامتحان", body: "{{student_name}}، نتيجتك في {{course_name}}: {{grade}} من {{max}}.", level: "plus" },
];

export function teacherSupport(teacherUserId: string): SupportContact {
  const rows = all<{ kind: string; value: string }>(
    `SELECT kind, value FROM teacher_support_channels WHERE teacher_user_id = ? AND is_public = 1 AND kind IN ('whatsapp','telegram')`, teacherUserId
  );
  return {
    whatsapp: rows.find((r) => r.kind === "whatsapp")?.value ?? null,
    telegram: rows.find((r) => r.kind === "telegram")?.value ?? null,
  };
}

/** نص الرسالة بالمتغيرات بس، من غير سطر الدعم، للمعاينة جوه كارت المستلم. */
export function renderBody(body: string, name: string, courseTitle: string, extra: { grade?: string; max?: string } = {}) {
  return String(body ?? "")
    .replace(/\{\{\s*student_name\s*\}\}/g, name)
    .replace(/\{\{\s*course_name\s*\}\}/g, courseTitle || "كورسك")
    .replace(/\{\{\s*grade\s*\}\}/g, extra.grade ?? "غير محدد")
    .replace(/\{\{\s*max\s*\}\}/g, extra.max ?? "غير محدد")
    // أي متغير مش متوفر في السياق ده بيتشال، عشان مفيش أقواس خام توصل للطالب
    .replace(/\{\{\s*[a-z_]+\s*\}\}/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function renderFor(body: string, name: string, courseTitle: string, support: SupportContact = {}, extra: { grade?: string; max?: string } = {}) {
  return withFooter(renderBody(body, name, courseTitle, extra), support);
}

/** المستلمون المسموح لهم: موافقة صريحة مطلوبة، وأي رفض بيشيله من أي قايمة. */
function allowed(rows: Recipient[]) {
  return rows.filter((r) => {
    if (!r.phone) return false;
    const opt = optinFor(r.phone);
    return Boolean(opt && !opt.opted_out_at);
  });
}

export function audienceFor(teacherUserId: string, key: string, courseId?: string | null): Recipient[] {
  const courseFilter = courseId ? " AND c.id = ?" : "";
  const base = (extra: string) => all<Recipient>(
    `SELECT DISTINCT u.id AS userId, u.full_name AS name, u.phone AS phone, c.title AS courseTitle
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_user_id
      WHERE c.teacher_user_id = ? AND e.status = 'active' ${courseFilter} ${extra}
      ORDER BY u.full_name LIMIT 300`,
    ...(courseId ? [teacherUserId, courseId] : [teacherUserId])
  );

  if (key === "paid") {
    const rows = base(`AND EXISTS (SELECT 1 FROM subscription_orders o WHERE o.course_id = c.id AND o.student_user_id = u.id AND o.status = 'confirmed')`);
    return allowed(rows);
  }
  if (key === "unpaid") {
    const rows = base(`AND NOT EXISTS (SELECT 1 FROM subscription_orders o WHERE o.course_id = c.id AND o.student_user_id = u.id AND o.status = 'confirmed')`);
    return allowed(rows);
  }
  // ===== قوايم مستوى الاحتراف =====
  if (key === "low_scores") {
    const rows = all<Recipient>(
      `SELECT DISTINCT u.id AS userId, u.full_name AS name, u.phone AS phone, c.title AS courseTitle
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN users u ON u.id = e.student_user_id
        WHERE c.teacher_user_id = ? AND e.status = 'active' ${courseFilter}
          AND (SELECT AVG(a.score * 100.0 / a.max_score)
                 FROM assessment_attempts a JOIN assessments s ON s.id = a.assessment_id
                WHERE s.teacher_user_id = ? AND a.student_user_id = u.id
                  AND a.status = 'graded' AND a.max_score > 0) < 50
        ORDER BY u.full_name LIMIT 300`,
      ...(courseId ? [teacherUserId, courseId, teacherUserId] : [teacherUserId, teacherUserId])
    );
    return allowed(rows);
  }
  if (key === "inactive") {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const rows = all<Recipient>(
      `SELECT DISTINCT u.id AS userId, u.full_name AS name, u.phone AS phone, c.title AS courseTitle
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN users u ON u.id = e.student_user_id
        WHERE c.teacher_user_id = ? AND e.status = 'active' ${courseFilter}
          AND NOT EXISTS (SELECT 1 FROM content_completions cc WHERE cc.user_id = u.id AND cc.completed_at >= ?)
        ORDER BY u.full_name LIMIT 300`,
      ...(courseId ? [teacherUserId, courseId, since] : [teacherUserId, since])
    );
    return allowed(rows);
  }
  if (key === "missing_homework") {
    const rows = all<Recipient>(
      `SELECT DISTINCT u.id AS userId, u.full_name AS name, u.phone AS phone, c.title AS courseTitle
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN users u ON u.id = e.student_user_id
        WHERE c.teacher_user_id = ? AND e.status = 'active' ${courseFilter}
          AND EXISTS (SELECT 1 FROM assessments s
                        WHERE s.course_id = c.id AND s.teacher_user_id = ?
                          AND s.kind = 'homework' AND s.status = 'published'
                          AND NOT EXISTS (SELECT 1 FROM assessment_attempts a
                                           WHERE a.assessment_id = s.id AND a.student_user_id = u.id))
        ORDER BY u.full_name LIMIT 300`,
      ...(courseId ? [teacherUserId, courseId, teacherUserId] : [teacherUserId, teacherUserId])
    );
    return allowed(rows);
  }
  // مجموعة مخصصة: اسمها ومعرّفها من عند المدرس، وأعضاؤها محفوظين.
  if (key.startsWith("group:")) {
    const groupId = key.slice("group:".length);
    const own = get<any>(`SELECT id FROM wa_groups WHERE id = ? AND teacher_user_id = ?`, groupId, teacherUserId);
    if (!own) return [];
    const rows = all<Recipient>(
      `SELECT u.id AS userId, u.full_name AS name, u.phone AS phone, '' AS courseTitle
         FROM wa_group_members m JOIN users u ON u.id = m.student_user_id
        WHERE m.group_id = ? ORDER BY u.full_name LIMIT 300`, groupId);
    return allowed(rows);
  }
  if (key === "guardians") {
    const rows = all<Recipient>(
      `SELECT DISTINCT p.id AS userId, p.full_name AS name, p.phone AS phone, c.title AS courseTitle
         FROM parent_student_links l
         JOIN users p ON p.id = l.parent_user_id
         JOIN enrollments e ON e.student_user_id = l.student_user_id AND e.status = 'active'
         JOIN courses c ON c.id = e.course_id
        WHERE l.status = 'active' AND c.teacher_user_id = ? ${courseFilter}
        ORDER BY p.full_name LIMIT 300`,
      ...(courseId ? [teacherUserId, courseId] : [teacherUserId])
    );
    return allowed(rows);
  }
  return allowed(base(""));
}

/** عدّاد سريع: كام واحد مسموح له في كل قايمة. */
export function audienceCounts(teacherUserId: string, courseId?: string | null) {
  return AUDIENCES.map((a) => ({ ...a, count: audienceFor(teacherUserId, a.key, courseId).length }));
}

export function teacherCourses(teacherUserId: string) {
  return all<{ id: string; title: string }>(
    `SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC LIMIT 100`, teacherUserId
  );
}

export function teacherPhone(teacherUserId: string) {
  return get<{ phone: string }>(`SELECT phone FROM users WHERE id = ?`, teacherUserId)?.phone ?? "";
}

export type ScheduledRow = { id: string; audience: string; course_id: string | null; body: string; send_at: string; status: string };

/** جدولة إرسال: بتتحفظ، وبتظهر جاهزة أول ما ميعادها يجي على الصفحة. */
export function createSchedule(teacherUserId: string, audience: string, courseId: string | null, body: string, sendAt: string) {
  const scheduleId = id("wsnd");
  run(`INSERT INTO wa_scheduled (id, teacher_user_id, audience, course_id, body, send_at, status, created_at) VALUES (?,?,?,?,?,?,'pending',?)`,
    scheduleId, teacherUserId, audience, courseId, body, sendAt, nowIso());
  return scheduleId;
}

export function listScheduled(teacherUserId: string) {
  return all<ScheduledRow>(
    `SELECT id, audience, course_id, body, send_at, status FROM wa_scheduled
      WHERE teacher_user_id = ? AND status = 'pending' ORDER BY send_at LIMIT 50`, teacherUserId
  );
}

export function cancelSchedule(teacherUserId: string, scheduleId: string) {
  run(`UPDATE wa_scheduled SET status = 'cancelled' WHERE id = ? AND teacher_user_id = ?`, scheduleId, teacherUserId);
}

export function audienceLabel(key: string, teacherUserId?: string) {
  const hit = AUDIENCES.find((a) => a.key === key);
  if (hit) return hit.label;
  if (key.startsWith("group:") && teacherUserId) {
    const g = get<any>(`SELECT name FROM wa_groups WHERE id = ? AND teacher_user_id = ?`, key.slice("group:".length), teacherUserId);
    if (g?.name) return String(g.name);
  }
  // مفتاح قديم أو مش معروف: مابنعرضش المفتاح الإنجليزي في الواجهة.
  return "قايمة طلاب";
}

/* ===== مجموعات الطلاب (مستوى الاحتراف) ===== */
export type GroupRow = { id: string; name: string; members: number };

export function teacherGroups(teacherUserId: string): GroupRow[] {
  try {
    return all<GroupRow>(
      `SELECT g.id, g.name, (SELECT COUNT(*) FROM wa_group_members m WHERE m.group_id = g.id) AS members
         FROM wa_groups g WHERE g.teacher_user_id = ? ORDER BY g.created_at DESC LIMIT 50`, teacherUserId);
  } catch { return []; }
}

/** إنشاء مجموعة: الأعضاء لازم يكونوا طلاب المدرس فعلًا. */
export function createGroup(teacherUserId: string, name: string, studentIds: string[]) {
  const clean = String(name ?? "").trim();
  if (!clean) return { ok: false as const, error: "اكتب اسم للمجموعة." };
  const mine = new Set(all<any>(
    `SELECT DISTINCT e.student_user_id AS id FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE c.teacher_user_id = ? AND e.status = 'active'`, teacherUserId).map((r: any) => String(r.id)));
  const ids = Array.from(new Set((studentIds ?? []).filter((s) => mine.has(String(s)))));
  if (!ids.length) return { ok: false as const, error: "اختار طالب واحد على الأقل." };
  const groupId = id("wg");
  const now = nowIso();
  run(`INSERT INTO wa_groups (id, teacher_user_id, name, created_at) VALUES (?,?,?,?)`, groupId, teacherUserId, clean, now);
  for (const sid of ids) {
    run(`INSERT OR IGNORE INTO wa_group_members (group_id, student_user_id, added_at) VALUES (?,?,?)`, groupId, sid, now);
  }
  return { ok: true as const, id: groupId, members: ids.length };
}

/** أعضاء مجموعة موجودة، للتعديل. */
export function groupMembers(teacherUserId: string, groupId: string): string[] {
  const own = get<any>(`SELECT id FROM wa_groups WHERE id = ? AND teacher_user_id = ?`, groupId, teacherUserId);
  if (!own) return [];
  try {
    return all<any>(`SELECT student_user_id AS id FROM wa_group_members WHERE group_id = ?`, groupId).map((r: any) => String(r.id));
  } catch { return []; }
}

/** تعديل مجموعة موجودة: نفس المعرّف، اسم جديد، وأعضاء جدد. */
export function updateGroup(teacherUserId: string, groupId: string, name: string, studentIds: string[]) {
  const own = get<any>(`SELECT id FROM wa_groups WHERE id = ? AND teacher_user_id = ?`, groupId, teacherUserId);
  if (!own) return { ok: false as const, error: "المجموعة مش موجودة." };
  const clean = String(name ?? "").trim();
  if (!clean) return { ok: false as const, error: "اكتب اسم للمجموعة." };
  const mine = new Set(all<any>(
    `SELECT DISTINCT e.student_user_id AS id FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE c.teacher_user_id = ? AND e.status = 'active'`, teacherUserId).map((r: any) => String(r.id)));
  const ids = Array.from(new Set((studentIds ?? []).filter((s) => mine.has(String(s)))));
  if (!ids.length) return { ok: false as const, error: "اختار طالب واحد على الأقل." };
  run(`UPDATE wa_groups SET name = ? WHERE id = ?`, clean, groupId);
  run(`DELETE FROM wa_group_members WHERE group_id = ?`, groupId);
  const now = nowIso();
  for (const sid of ids) {
    run(`INSERT OR IGNORE INTO wa_group_members (group_id, student_user_id, added_at) VALUES (?,?,?)`, groupId, sid, now);
  }
  return { ok: true as const, id: groupId, members: ids.length };
}

export function deleteGroup(teacherUserId: string, groupId: string) {
  const own = get<any>(`SELECT id FROM wa_groups WHERE id = ? AND teacher_user_id = ?`, groupId, teacherUserId);
  if (!own) return { ok: false as const, error: "المجموعة مش موجودة." };
  run(`DELETE FROM wa_group_members WHERE group_id = ?`, groupId);
  run(`DELETE FROM wa_groups WHERE id = ?`, groupId);
  return { ok: true as const };
}

/* ===== النتائج (مستوى المتقدمة فما فوق) ===== */
export function teacherAssessments(teacherUserId: string) {
  try {
    return all<{ id: string; title: string; kind: string }>(
      `SELECT id, title, kind FROM assessments WHERE teacher_user_id = ? AND status = 'published'
        ORDER BY COALESCE(published_at, created_at) DESC LIMIT 100`, teacherUserId);
  } catch { return []; }
}

/** درجة كل طالب في امتحان معيّن، عشان الرسالة تتكتب مرة وتتفرّع بالأرقام. */
export function gradesFor(teacherUserId: string, assessmentId: string) {
  const map = new Map<string, { score: number; max: number }>();
  try {
    const rows = all<any>(
      `SELECT a.student_user_id AS id, MAX(a.score) AS score, MAX(a.max_score) AS max_score
         FROM assessment_attempts a JOIN assessments s ON s.id = a.assessment_id
        WHERE a.assessment_id = ? AND s.teacher_user_id = ? AND a.status = 'graded'
        GROUP BY a.student_user_id`, assessmentId, teacherUserId);
    for (const r of rows) map.set(String(r.id), { score: Number(r.score ?? 0), max: Number(r.max_score ?? 0) });
  } catch { /* لا شيء */ }
  return map;
}

/** إحصائيات الاستخدام اللي بتظهر للمدرس (مستوى المتقدمة). */
export function sendStats(teacherUserId: string) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  try {
    const row = get<any>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN sent_at >= ? THEN 1 ELSE 0 END) AS last30,
              SUM(CASE WHEN sent_at >= ? AND status = 'sent' THEN 1 ELSE 0 END) AS ok30,
              COUNT(DISTINCT student_user_id) AS people
         FROM wa_log WHERE owner_user_id = ?`, since, since, teacherUserId);
    const byAudience = all<any>(
      `SELECT audience, COUNT(*) AS n FROM wa_scheduled WHERE teacher_user_id = ? GROUP BY audience`, teacherUserId);
    return {
      total: Number(row?.total ?? 0), last30: Number(row?.last30 ?? 0),
      ok30: Number(row?.ok30 ?? 0), people: Number(row?.people ?? 0), byAudience,
    };
  } catch { return { total: 0, last30: 0, ok30: 0, people: 0, byAudience: [] as any[] }; }
}
