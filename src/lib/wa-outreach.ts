/** قوائم المستلمين والقوالب الجاهزة لصفحة «الرسايل» عند المدرس. */
import { all, get, id, nowIso, run } from "./db";
import { optinFor } from "./whatsapp-store";
import { withFooter, type SupportContact } from "./send-channel";

export type Recipient = { userId: string; name: string; phone: string; courseTitle: string };

export const AUDIENCES: { key: string; label: string; hint: string }[] = [
  { key: "course", label: "طلاب كورس", hint: "كل الطلاب المشتركين في كورس واحد." },
  { key: "paid", label: "اللي دفعوا", hint: "اللي اشتراكهم اتأكد في الكورسات." },
  { key: "unpaid", label: "اللي ما دفعوش", hint: "مشتركين من غير دفعة مؤكدة." },
  { key: "guardians", label: "أولياء الأمور", hint: "أولياء الأمور المرتبطين بالطلاب." },
];

export const MESSAGE_TEMPLATES: { key: string; label: string; body: string }[] = [
  { key: "lecture", label: "محاضرة جديدة نزلت", body: "أهلاً {{student_name}}، محاضرة جديدة نزلت في {{course_name}}. افتح المنصة وشوفها." },
  { key: "reminder", label: "تذكير بحصة", body: "تذكير يا {{student_name}}: حصتك في {{course_name}} قربت. متنساش الميعاد." },
  { key: "homework", label: "الواجب", body: "{{student_name}}، الواجب الجديد في {{course_name}} متاح على المنصة. سلّمه قبل الميعاد." },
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

export function renderFor(body: string, name: string, courseTitle: string, support: SupportContact = {}) {
  return withFooter(String(body ?? "")
    .replace(/\{\{\s*student_name\s*\}\}/g, name)
    .replace(/\{\{\s*course_name\s*\}\}/g, courseTitle), support);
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

export function audienceLabel(key: string) {
  return AUDIENCES.find((a) => a.key === key)?.label ?? key;
}
