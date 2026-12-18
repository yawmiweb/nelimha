import { pct, countN } from "@/lib/format";
/**
 * حملات واتساب اليدوية: كل رقم بيتحسب من حالة الطالب نفسه،
 * والقائمة بتحفظ اللي اتبعت في القاعدة عشان ترجع تكمل من مكانها.
 */
import { all, get, run, id, nowIso } from "@/lib/db";
import { renderMessage } from "@/lib/whatsapp";

export type OwnerKind = "teacher" | "academy" | "admin";
export type LectureMode = "broadcast" | "latest" | "behind";
export type Recipient = "student" | "guardian";

export interface LectureRow {
  id: string; title: string; date: string | null; order: number;
  exam_id: string | null; exam_title: string | null;
}

export interface CampaignFilters {
  course_id?: string;
  status?: "all" | "behind" | "ontrack";
  lecture_id?: string | null;
  min_grade?: number | null;
  max_grade?: number | null;
  is_new?: boolean;
  is_top?: boolean;
  missing_phone_only?: boolean;
  period_days?: number | null;
}

export interface StudentRow {
  student_id: string;
  name: string;
  phone: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  target_phone: string | null;
  target_kind: Recipient;
  behind_from: string | null;
  behind_count: number;
  last_exam: string | null;
  last_exam_grade: number | null;
  last_exam_max: number | null;
  watched: number;
  total_lectures: number;
  is_new: boolean;
  avg_percent: number | null;
  lectures: { id: string; title: string; date: string | null; watched: boolean; exam: string | null; grade: string | null; passed: boolean | null }[];
  resolved_lecture_id: string | null;
  resolved_lecture_name: string | null;
  resolved_lecture_date: string | null;
  body: string;
  state: "none" | "sent" | "replied";
  sent_at: string | null;
  report_token: string | null;
  phone_ok: boolean;
}

const PASS = 0.5;

export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const d = String(raw).replace(/[^\d]/g, "");
  if (!d) return null;
  if (d.startsWith("20") && d.length >= 11) return d;
  if (d.startsWith("0") && d.length === 11) return "20" + d.slice(1);
  if (d.length === 10 && d.startsWith("1")) return "20" + d;
  if (d.length >= 11 && d.length <= 15) return d;
  return null;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function ownerCourses(ownerId: string, kind: OwnerKind) {
  if (kind === "admin") return all<any>(`SELECT id, title FROM courses ORDER BY title LIMIT 200`);
  const col = kind === "academy" ? "academy_user_id" : "teacher_user_id";
  return all<any>(`SELECT id, title FROM courses WHERE ${col} = ? ORDER BY title LIMIT 200`, ownerId);
}

export function ownerLectures(ownerId: string, kind: OwnerKind, courseId?: string | null): LectureRow[] {
  const params: any[] = [];
  let where = "l.is_published = 1";
  if (courseId) { where += " AND cu.course_id = ?"; params.push(courseId); }
  if (kind !== "admin") {
    where += ` AND c.${kind === "academy" ? "academy_user_id" : "teacher_user_id"} = ?`;
    params.push(ownerId);
  }
  const rows = all<any>(
    `SELECT l.id, l.title, cu.position AS upos, l.position AS lpos, cu.course_id,
            (SELECT MIN(ci.created_at) FROM content_items ci
               JOIN lecture_sections ls ON ls.id = ci.section_id
              WHERE ls.lecture_id = l.id) AS pub_date,
            (SELECT a.id FROM assessments a WHERE a.lecture_id = l.id AND a.kind = 'exam'
              ORDER BY a.created_at LIMIT 1) AS exam_id,
            (SELECT a.title FROM assessments a WHERE a.lecture_id = l.id AND a.kind = 'exam'
              ORDER BY a.created_at LIMIT 1) AS exam_title
       FROM lectures l
       JOIN course_units cu ON cu.id = l.unit_id
       JOIN courses c ON c.id = cu.course_id
      WHERE ${where}
      ORDER BY cu.position, l.position LIMIT 500`, ...params);
  return rows.map((r, i) => ({
    id: r.id, title: r.title, date: r.pub_date ?? null, order: i,
    exam_id: r.exam_id ?? null, exam_title: r.exam_title ?? null,
  }));
}

function latestAttempt(studentId: string, assessmentId: string) {
  return get<any>(
    `SELECT score, max_score, graded_at FROM assessment_attempts
      WHERE assessment_id = ? AND student_user_id = ? AND status = 'graded'
      ORDER BY graded_at DESC LIMIT 1`, assessmentId, studentId);
}

export function studentsForCourse(courseId: string) {
  return all<any>(
    `SELECT u.id, u.full_name, u.phone, u.created_at,
            sp.guardian_phone,
            (SELECT u2.full_name FROM parent_student_links pl JOIN users u2 ON u2.id = pl.parent_user_id
              WHERE pl.student_user_id = u.id AND pl.status = 'active' AND pl.decided_at IS NOT NULL LIMIT 1) AS guardian_name,
            (SELECT u2.phone FROM parent_student_links pl JOIN users u2 ON u2.id = pl.parent_user_id
              WHERE pl.student_user_id = u.id AND pl.status = 'active' AND pl.decided_at IS NOT NULL LIMIT 1) AS guardian_phone
       FROM enrollments e JOIN users u ON u.id = e.student_user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE e.course_id = ? AND e.status = 'active'
      ORDER BY u.full_name LIMIT 500`, courseId);
}

/** حالة الطالب بالنسبة لمحاضرات الكورس: اللي اتفرج عليه، درجات الامتحانات، والتأخير */
export function studentProgress(studentId: string, lectures: LectureRow[]) {
  const watchedIds = new Set(
    all<any>(`SELECT DISTINCT ls.lecture_id AS lid
                FROM content_completions cc
                JOIN content_items ci ON ci.id = cc.content_item_id
                JOIN lecture_sections ls ON ls.id = ci.section_id
               WHERE cc.user_id = ?`, studentId).map((r) => r.lid));
  const rows = lectures.map((l) => {
    const at = l.exam_id ? latestAttempt(studentId, l.exam_id) : null;
    const passed = at && at.max_score ? at.score / at.max_score >= PASS : (at ? true : null);
    return {
      id: l.id, title: l.title, date: l.date,
      watched: watchedIds.has(l.id),
      exam: l.exam_title, grade: at ? `${Math.round(at.score)} من ${Math.round(at.max_score)}` : null,
      passed: passed as boolean | null,
    };
  });
  const firstUnpassed = lectures.findIndex((l, i) => l.exam_id && rows[i].passed !== true);
  let behindFromIdx: number | null = null;
  if (firstUnpassed >= 0) behindFromIdx = Math.min(firstUnpassed + 1, lectures.length - 1);
  if (firstUnpassed >= 0 && firstUnpassed + 1 >= lectures.length) behindFromIdx = lectures.length - 1;
  const behindFrom = behindFromIdx === null ? null : lectures[behindFromIdx];
  const behindCount = behindFromIdx === null ? 0 : lectures.length - behindFromIdx;
  let last: any = null;
  for (const l of lectures) {
    if (!l.exam_id) continue;
    const at = latestAttempt(studentId, l.exam_id);
    if (at && (!last || String(at.graded_at) > String(last.graded_at))) last = { ...at, title: l.exam_title };
  }
  return {
    rows,
    behind_from: behindFrom?.title ?? null,
    behind_from_id: behindFrom?.id ?? null,
    behind_count: behindCount,
    last_exam: last ? `${last.title} — ${Math.round(last.score)} من ${Math.round(last.max_score)}` : null,
    last_exam_grade: last ? Math.round(last.score) : null,
    last_exam_max: last ? Math.round(last.max_score) : null,
    watched: rows.filter((r) => r.watched).length,
  };
}

export function resolveLectureFor(
  student: { id: string; behind_from_id: string | null },
  mode: LectureMode, pickedId: string | null, lectures: LectureRow[]): LectureRow | null {
  if (mode === "broadcast") return lectures.find((l) => l.id === pickedId) ?? null;
  if (mode === "latest") return lectures.length ? lectures[lectures.length - 1] : null;
  if (student.behind_from_id) return lectures.find((l) => l.id === student.behind_from_id) ?? null;
  return lectures.length ? lectures[lectures.length - 1] : null;
}

export function reportToken(studentId: string, courseId: string, periodDays: number | null = null): string {
  const found = get<any>(`SELECT token, period_days FROM wa_report_tokens WHERE student_user_id = ? AND course_id = ?`, studentId, courseId);
  if (found) {
    if ((found.period_days ?? null) !== (periodDays ?? null)) {
      run(`UPDATE wa_report_tokens SET period_days = ? WHERE token = ?`, periodDays, found.token);
    }
    return found.token;
  }
  const token = id("rpt").replace(/[^a-zA-Z0-9]/g, "").slice(-18) + Math.random().toString(36).slice(2, 8);
  run(`INSERT INTO wa_report_tokens (token, student_user_id, course_id, note, created_at) VALUES (?,?,?,NULL,?)`,
    token, studentId, courseId, nowIso());
  return token;
}

/** تقرير الطالب: صفحات كاملة، وكل رقم بيتحسب للفترة المختارة */
export function reportData(studentId: string, courseId: string, periodDays: number | null = null) {
  const student = get<any>(`SELECT id, full_name, phone FROM users WHERE id = ?`, studentId);
  const course = get<any>(
    `SELECT c.*, u.full_name AS teacher_name, s.name_ar AS subject_name
       FROM courses c JOIN users u ON u.id = c.teacher_user_id
       LEFT JOIN subjects s ON s.id = c.subject_id WHERE c.id = ?`, courseId);
  if (!student || !course) return null;
  const allLectures = ownerLectures("", "admin", courseId);
  const cutoff = periodDays ? new Date(Date.now() - periodDays * 864e5).toISOString() : null;
  const lectures = cutoff ? allLectures.filter((l) => !l.date || String(l.date) >= cutoff) : allLectures;
  const prog = studentProgress(studentId, allLectures);
  const progMap = new Map(prog.rows.map((r) => [r.id, r]));

  const lectureRows = lectures.map((l) => {
    const r = progMap.get(l.id);
    return { id: l.id, title: l.title, date: l.date, watched: !!r?.watched, grade: r?.grade ?? null, passed: r?.passed ?? null };
  });

  const examRows = all<any>(
    `SELECT a.id, a.title, a.created_at,
            (SELECT at.score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS score,
            (SELECT at.max_score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS max_score,
            (SELECT at.graded_at FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS graded_at
       FROM assessments a
      WHERE a.course_id = ? AND a.kind = 'exam' AND a.status != 'archived'
      ORDER BY a.created_at LIMIT 300`, studentId, studentId, studentId, courseId)
    .filter((e) => !cutoff || String(e.graded_at ?? e.created_at) >= cutoff)
    .map((e) => ({
      title: e.title, date: e.graded_at ?? e.created_at,
      grade: e.score !== null && e.score !== undefined ? `${Math.round(e.score)} من ${Math.round(e.max_score)}` : null,
      percent: e.score !== null && e.score !== undefined && e.max_score ? Math.round((e.score / e.max_score) * 100) : null,
      taken: e.score !== null && e.score !== undefined,
    }));

  const homeworkRows = all<any>(
    `SELECT a.id, a.title, a.created_at,
            (SELECT at.score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS score,
            (SELECT at.max_score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS max_score,
            (SELECT COUNT(*) FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?) AS tries
       FROM assessments a
      WHERE a.course_id = ? AND a.kind = 'homework' AND a.status != 'archived'
      ORDER BY a.created_at LIMIT 300`, studentId, studentId, studentId, courseId)
    .filter((h) => !cutoff || String(h.created_at) >= cutoff)
    .map((h) => ({
      title: h.title, date: h.created_at,
      submitted: Number(h.tries) > 0,
      grade: h.score !== null && h.score !== undefined ? `${Math.round(h.score)} من ${Math.round(h.max_score)}` : null,
    }));

  // كل محاضرة بقى مجموعة، وجوّاها بنودها بالترتيب: شرح، حل التطبيق، واجب، حل الواجب، امتحان، حل الامتحان
  const groups = lectureRows.map((l) => {
    const items = all<any>(
      `SELECT ci.id, ci.title, ci.type, ls.title AS section
         FROM content_items ci JOIN lecture_sections ls ON ls.id = ci.section_id
        WHERE ls.lecture_id = ? AND ci.is_visible = 1
        ORDER BY ls.position, ci.position`, l.id);
    const done = new Set(all<any>(
      `SELECT ci.id FROM content_completions cc JOIN content_items ci ON ci.id = cc.content_item_id
         JOIN lecture_sections ls ON ls.id = ci.section_id
        WHERE ls.lecture_id = ? AND cc.user_id = ?`, l.id, studentId).map((r) => r.id));
    const vids = items.filter((i) => String(i.type).startsWith("video"));
    const hw = all<any>(
      `SELECT a.id, a.title,
              (SELECT at.score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS score,
              (SELECT at.max_score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS max_score,
              (SELECT COUNT(*) FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?) AS tries
         FROM assessments a WHERE a.lecture_id = ? AND a.kind = 'homework' AND a.status != 'archived'`, studentId, studentId, studentId, l.id);
    const ex = all<any>(
      `SELECT a.id, a.title,
              (SELECT at.score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS score,
              (SELECT at.max_score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ? AND at.status = 'graded' ORDER BY at.graded_at DESC LIMIT 1) AS max_score,
              (SELECT COUNT(*) FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?) AS tries
         FROM assessments a WHERE a.lecture_id = ? AND a.kind = 'exam' AND a.status != 'archived'`, studentId, studentId, studentId, l.id);
    const isSol = (t: string) => /حل/.test(t);
    const expl = vids.find((v) => !isSol(v.title)) ?? null;
    const solHw = vids.find((v) => isSol(v.title) && /واجب/.test(v.title)) ?? null;
    const solEx = vids.find((v) => isSol(v.title) && /امتحان/.test(v.title)) ?? null;
    const solApp = vids.find((v) => isSol(v.title) && !/واجب|امتحان/.test(v.title)) ?? null;
    const grade = (r: any) => (r.score !== null && r.score !== undefined ? `${Math.round(r.score)} / ${Math.round(r.max_score)}` : null);
    const vid = (label: string, v: any) => v ? {
      key: "v:" + v.id, label, sub: v.title, kind: "video",
      value: done.has(v.id) ? "اتفرج عليه" : "ما اتفرجش", ok: done.has(v.id),
    } : null;
    const list = [
      vid("شرح المحاضرة", expl),
      vid("حل التطبيق", solApp),
      ...hw.map((h) => ({ key: "h:" + h.id, label: "واجب المحاضرة", sub: h.title, kind: "homework",
        value: Number(h.tries) > 0 ? (grade(h) ?? "اتسلّم") : "مش مسلَّم", ok: Number(h.tries) > 0 })),
      vid("حل الواجب", solHw),
      ...ex.map((e) => ({ key: "e:" + e.id, label: "امتحان المحاضرة", sub: e.title, kind: "exam",
        value: Number(e.tries) > 0 ? (grade(e) ?? "اتعمل") : "ما دخلهوش", ok: Number(e.tries) > 0 })),
      vid("حل الامتحان", solEx),
    ].filter(Boolean);
    return { id: l.id, title: l.title, date: l.date, watched: l.watched, items: list };
  }).filter((g) => g.items.length > 0);

  const guardian = get<any>(
    `SELECT u.full_name, u.phone FROM parent_student_links pl JOIN users u ON u.id = pl.parent_user_id
      WHERE pl.student_user_id = ? AND pl.status = 'active' AND pl.decided_at IS NOT NULL LIMIT 1`, studentId);

  const watched = lectureRows.filter((l) => l.watched).length;
  const behind = lectureRows.filter((l) => !l.watched).length;
  const notPassed = examRows.filter((e) => !e.taken || (e.percent !== null && e.percent < 50)).length;
  const missingHw = homeworkRows.filter((h) => !h.submitted).length;
  const graded = examRows.filter((e) => e.percent !== null);
  const avg = graded.length ? Math.round(graded.reduce((s, e) => s + (e.percent ?? 0), 0) / graded.length) : null;
  const note = closingNote({ watched, total: lectureRows.length, behind, avg, missingHw, lastExam: prog.last_exam });

  return {
    student, course, guardian: guardian ?? null,
    period: periodDays ? `آخر ${countN(periodDays, "day")}` : "من بداية الكورس",
    lectures: lectureRows, exams: examRows, homework: homeworkRows,
    watched, total: lectureRows.length, behind, notPassed, missingHw, avg, groups,
    behindFrom: prog.behind_from, lastExam: prog.last_exam, note,
  };
}

/** الخلاصة بتتولد من البيانات نفسها، والمدرس يقدر يعدّلها قبل الإرسال */
export function closingNote(d: { watched: number; total: number; behind: number; avg: number | null; missingHw: number; lastExam: string | null }) {
  const parts: string[] = [];
  if (d.total > 0 && d.watched >= d.total) parts.push("خلّص كل محاضرات الكورس، وده مجهود يستاهل تقدير.");
  else if (d.watched === 0) parts.push("لسه ما بدأش يتفرج على المحاضرات، ومحتاج دفعة من الأول.");
  else if (d.behind >= 3) parts.push(`متأخر في ${countN(d.behind, "lecture")}، والمطلوب منه يلحق نفسه قبل ما التأخير يكبر.`);
  else if (d.behind > 0) parts.push(`متأخر في ${countN(d.behind, "lecture")}، ولو ظبط يومين في الأسبوع هيلحق بسهولة.`);
  else parts.push("ماشي مع المحاضرات في وقتها، وده أهم حاجة.");
  if (d.avg !== null) {
    if (d.avg >= 85) parts.push(`ومستواه في الامتحانات عالي (${pct(d.avg)})، فالمطلوب منه يحافظ على المستوى.`);
    else if (d.avg >= 60) parts.push(`ومستواه في الامتحانات متوسط (${pct(d.avg)})، فمحتاج مراجعة أكتر بعد كل محاضرة.`);
    else parts.push(`ومستواه في الامتحانات ضعيف (${pct(d.avg)})، فمحتاج متابعة قريبة وحل واجبات أكتر.`);
  } else {
    parts.push("لسه مفيش امتحان متصحح يقيس مستواه.");
  }
  if (d.missingHw > 0) parts.push(`وفاضل ${countN(d.missingHw, "homework")} مش مسلَّم.`);
  return parts.join(" ");
}

export interface CampaignConfig {
  course_id: string;
  recipient: Recipient;
  mode: LectureMode;
  lecture_id: string | null;
  message_body: string;
  filters: CampaignFilters;
  campaign_id?: string | null;
}

export function buildCampaign(ownerId: string, kind: OwnerKind, cfg: CampaignConfig): StudentRow[] {
  const lectures = ownerLectures(ownerId, kind, cfg.course_id);
  const students = studentsForCourse(cfg.course_id);
  const course = get<any>(`SELECT title FROM courses WHERE id = ?`, cfg.course_id);
  const ownerName = get<any>(`SELECT full_name FROM users WHERE id = ?`, ownerId)?.full_name ?? null;
  const campaignId = cfg.campaign_id ?? "preview";
  const sends = all<any>(`SELECT student_user_id, status, sent_at FROM wa_campaign_sends WHERE campaign_id = ?`, campaignId);
  const sendMap = new Map(sends.map((s) => [s.student_user_id, s]));
  const f = cfg.filters ?? {};
  const out: StudentRow[] = [];
  for (const s of students) {
    const prog = studentProgress(s.id, lectures);
    const isNew = s.created_at ? Date.now() - Date.parse(s.created_at) < 14 * 864e5 : false;
    const avg = prog.last_exam_max ? Math.round((prog.last_exam_grade! / prog.last_exam_max) * 100) : null;
    if (f.status === "behind" && prog.behind_count === 0) continue;
    if (f.status === "ontrack" && prog.behind_count > 0) continue;
    if (f.lecture_id && prog.behind_from_id !== f.lecture_id && cfg.mode === "behind") {
      /* فلتر المحاضرة في وضع المتأخرين معناه: متأخر من المحاضرة دي تحديدًا */
      if (prog.behind_from_id !== f.lecture_id) continue;
    }
    if (f.min_grade !== null && f.min_grade !== undefined && (avg === null || avg < f.min_grade)) continue;
    if (f.max_grade !== null && f.max_grade !== undefined && (avg === null || avg > f.max_grade)) continue;
    if (f.is_new && !isNew) continue;
    if (f.is_top && (avg === null || avg < 80)) continue;
    const lec = resolveLectureFor({ id: s.id, behind_from_id: prog.behind_from_id }, cfg.mode, cfg.lecture_id, lectures);
    const phone = cfg.recipient === "guardian"
      ? normalizePhone(s.guardian_phone)
      : normalizePhone(s.phone);
    const token = reportToken(s.id, cfg.course_id, cfg.filters?.period_days ?? null);
    const body = renderMessage(cfg.message_body, {
      student_name: String(s.full_name ?? "").split(" ")[0],
      course_name: course?.title ?? null,
      lecture_name: lec?.title ?? null,
      lecture_date: lec?.date ? new Date(lec.date).toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }) : null,
      last_exam: prog.last_exam,
      behind_lectures: prog.behind_count ? `${prog.behind_count} محاضرات` : null,
      missing_homework: null,
      progress_percent: pct((prog.watched / (lectures.length || 1)) * 100),
      report_link: `${process.env.APP_BASE_URL ?? "https://nelimha.onrender.com"}/r/${token}`,
      teacher_name: ownerName,
      platform_name: "نِلِمّها",
      guardian_name: s.guardian_name,
    });
    const st = sendMap.get(s.id);
    if (f.missing_phone_only && phone) continue;
    out.push({
      student_id: s.id, name: s.full_name,
      phone: s.phone ?? null, guardian_name: s.guardian_name ?? null, guardian_phone: s.guardian_phone ?? null,
      target_phone: phone, target_kind: cfg.recipient,
      behind_from: prog.behind_from, behind_count: prog.behind_count,
      last_exam: prog.last_exam, last_exam_grade: prog.last_exam_grade, last_exam_max: prog.last_exam_max,
      watched: prog.watched, total_lectures: lectures.length,
      is_new: isNew, avg_percent: avg,
      lectures: prog.rows,
      resolved_lecture_id: lec?.id ?? null, resolved_lecture_name: lec?.title ?? null,
      resolved_lecture_date: lec?.date ?? null,
      body, state: (st?.status as any) ?? "none", sent_at: st?.sent_at ?? null,
      report_token: token, phone_ok: !!phone,
    });
  }
  return out;
}

export function recordSend(campaignId: string, studentId: string, targetKind: string, phone: string | null, body: string) {
  const existing = get<any>(`SELECT id FROM wa_campaign_sends WHERE campaign_id = ? AND student_user_id = ? AND target_kind = ?`,
    campaignId, studentId, targetKind);
  if (existing) {
    run(`UPDATE wa_campaign_sends SET status = 'sent', sent_at = ?, body = ?, target_phone = ? WHERE id = ?`,
      nowIso(), body, phone, existing.id);
    return;
  }
  run(`INSERT INTO wa_campaign_sends (id, campaign_id, student_user_id, target_kind, target_phone, body, status, sent_at)
       VALUES (?,?,?,?,?,?, 'sent', ?)`, id("wacs"), campaignId, studentId, targetKind, phone, body, nowIso());
}

export function saveCampaign(ownerId: string, cfg: CampaignConfig & { title?: string }) {
  const now = nowIso();
  if (cfg.campaign_id) {
    run(`UPDATE wa_campaigns SET title = ?, course_id = ?, recipient = ?, mode = ?, lecture_id = ?, message_body = ?, filters_json = ?, updated_at = ?
         WHERE id = ? AND owner_user_id = ?`,
      cfg.title ?? "", cfg.course_id, cfg.recipient, cfg.mode, cfg.lecture_id, cfg.message_body,
      JSON.stringify(cfg.filters ?? {}), now, cfg.campaign_id, ownerId);
    return cfg.campaign_id;
  }
  const cid = id("wac");
  run(`INSERT INTO wa_campaigns (id, owner_user_id, title, course_id, recipient, mode, lecture_id, message_body, filters_json, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    cid, ownerId, cfg.title ?? "", cfg.course_id, cfg.recipient, cfg.mode, cfg.lecture_id, cfg.message_body,
    JSON.stringify(cfg.filters ?? {}), now, now);
  return cid;
}

export function listPresets(ownerId: string) {
  return all<any>(`SELECT id, name, filters_json, created_at FROM wa_presets WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 50`, ownerId)
    .map((p) => ({ id: p.id, name: p.name, filters: JSON.parse(p.filters_json || "{}") }));
}

export function savePreset(ownerId: string, name: string, filters: CampaignFilters) {
  run(`INSERT INTO wa_presets (id, owner_user_id, name, filters_json, created_at) VALUES (?,?,?,?,?)`,
    id("wap"), ownerId, name.slice(0, 60), JSON.stringify(filters ?? {}), nowIso());
}
