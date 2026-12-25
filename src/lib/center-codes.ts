import { all, get, id, nowIso, run } from "./db";
import { teacherApproved } from "@/lib/review";

/**
 * أكواد السنتر: المدرس بيولّد كود لعدد طلاب محدد (كرسي لكل طالب)، والطالب بيفعّله
 * مرة واحدة فياخد اشتراك في الكورس. كل استخدام بيتسجل في سجل الاستخدام.
 */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomChunk(n: number) {
  let out = "";
  for (let i = 0; i < n; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export function makeCode(): string {
  return `NLM-${randomChunk(4)}-${randomChunk(4)}`;
}

export interface CenterCode {
  id: string; code: string; teacher_user_id: string; course_id: string | null;
  seats: number; used: number; expires_at: string | null; is_active: number;
  note: string | null; created_at: string; course_title?: string | null;
}

export function codesFor(teacherUserId: string): CenterCode[] {
  try {
    return all<CenterCode>(
      `SELECT c.*, co.title AS course_title FROM center_codes c
         LEFT JOIN courses co ON co.id = c.course_id
        WHERE c.teacher_user_id = ? ORDER BY c.created_at DESC LIMIT 200`, teacherUserId
    );
  } catch { return []; }
}

export function usesFor(codeId: string) {
  return all<any>(
    `SELECT u.used_at, u.student_user_id, us.full_name FROM center_code_uses u
       JOIN users us ON us.id = u.student_user_id
      WHERE u.code_id = ? ORDER BY u.used_at DESC LIMIT 200`, codeId
  );
}

/** توليد عدد أكواد بكراسي محددة وكورس محدد. */
export function generateCodes(opts: { teacherUserId: string; courseId: string; count: number; seats: number; expiresAt?: string | null; note?: string | null }) {
  const made: string[] = [];
  const count = Math.max(1, Math.min(100, opts.count));
  for (let i = 0; i < count; i++) {
    let code = makeCode();
    for (let tries = 0; tries < 5 && get(`SELECT 1 AS x FROM center_codes WHERE code = ?`, code); tries++) code = makeCode();
    run(`INSERT INTO center_codes (id, code, teacher_user_id, course_id, seats, used, expires_at, is_active, note, created_at)
         VALUES (?,?,?,?,?,0,?,1,?,?)`,
      id("cc"), code, opts.teacherUserId, opts.courseId, Math.max(1, Math.min(500, opts.seats)),
      opts.expiresAt ?? null, opts.note ?? null, nowIso());
    made.push(code);
  }
  return made;
}

export function setCodeActive(teacherUserId: string, codeId: string, active: boolean) {
  return run(`UPDATE center_codes SET is_active = ? WHERE id = ? AND teacher_user_id = ?`, active ? 1 : 0, codeId, teacherUserId).changes;
}

export type RedeemResult =
  | { ok: true; courseId: string; courseTitle: string; codeId: string }
  | { ok: false; error: string };

/** تفعيل كود من الطالب: فحص الكود والكراسي والصلاحية، وبعدها اشتراك في الكورس. */
export function redeemCode(studentUserId: string, rawCode: string): RedeemResult {
  const code = String(rawCode ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!code) return { ok: false, error: "اكتب كود السنتر." };
  const row = get<any>(`SELECT * FROM center_codes WHERE upper(code) = ?`, code);
  if (!row) return { ok: false, error: "الكود مش موجود. راجع الكود مع المدرس." };
  if (!row.is_active) return { ok: false, error: "الكود ده متوقف. كلّم المدرس." };
  if (row.expires_at && row.expires_at < nowIso()) return { ok: false, error: "مدة الكود خلصت. كلّم المدرس." };
  if (Number(row.used) >= Number(row.seats)) return { ok: false, error: "الكود خلص، كل الكراسي اتاخدت." };
  const again = get<any>(`SELECT 1 AS x FROM center_code_uses WHERE code_id = ? AND student_user_id = ?`, row.id, studentUserId);
  if (again) return { ok: false, error: "انت فعّلت الكود ده قبل كده." };
  const course = row.course_id ? get<any>(`SELECT id, title, teacher_user_id FROM courses WHERE id = ?`, row.course_id) : null;
  if (!course) return { ok: false, error: "الكود مش مربوط بكورس صالح. كلّم المدرس." };
  // كورس مدرس لسه تحت المراجعة مابيستقبلش طلاب، حتى بكود السنتر.
  if (course.teacher_user_id && !teacherApproved(course.teacher_user_id)) {
    return { ok: false, error: "الكورس ده لسه مش متاح، المدرس حسابه تحت المراجعة." };
  }
  const existing = get<any>(`SELECT id, status FROM enrollments WHERE course_id = ? AND student_user_id = ?`, course.id, studentUserId);
  if (existing && existing.status === "active") return { ok: false, error: "انت مشترك في الكورس ده بالفعل." };
  const now = nowIso();
  if (existing) run(`UPDATE enrollments SET status = 'active', source = 'center_code', starts_at = ? WHERE id = ?`, now, existing.id);
  else run(`INSERT INTO enrollments (id, course_id, student_user_id, status, source, starts_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    id("enr"), course.id, studentUserId, "active", "center_code", now, null, now);
  run(`INSERT INTO center_code_uses (id, code_id, student_user_id, used_at) VALUES (?,?,?,?)`, id("ccu"), row.id, studentUserId, now);
  run(`UPDATE center_codes SET used = used + 1 WHERE id = ?`, row.id);
  return { ok: true, courseId: course.id, courseTitle: course.title, codeId: row.id };
}
