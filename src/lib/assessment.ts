import { all, get, id, nowIso, run, tx } from "./db";
import { whenPassed } from "./when";
import { resultVisibility } from "./result-visibility";
import { verifiedParentsOf } from "./parent-links";
import { sharesProgress } from "./student";
import { pdfPageInk, renderPdfPages, saveBuffer } from "./media";
import { audit, awardPoints, notify } from "./system";
import { ar } from "./format";
import { countN } from "@/lib/format";

export const OPTION_SETS: Record<string, string[]> = {
  arabic: ["أ", "ب", "ج", "د"],
  latin: ["A", "B", "C", "D"],
  numbers: ["1", "2", "3", "4"],
};
export const LETTERS = ["a", "b", "c", "d", "e", "f"];

export interface AssessmentSettings {
  attempts_allowed: number;
  time_limit_min: number | null;
  opens_at: string | null;
  closes_at: string | null;
  pass_percent: number;
  show_score: "immediate" | "after_grading" | "scheduled" | "hidden";
  result_at: string | null;
  show_answers: boolean;
  show_analysis_file: boolean;
  allow_late: boolean;
  late_penalty_percent: number;
  order_mode: "original" | "random";
  notify_parent: boolean;
}
export const DEFAULT_SETTINGS: AssessmentSettings = {
  attempts_allowed: 1, time_limit_min: null, opens_at: null, closes_at: null, pass_percent: 60,
  show_score: "immediate", result_at: null, show_answers: true, show_analysis_file: true, allow_late: true,
  late_penalty_percent: 0, order_mode: "original", notify_parent: true,
};
export function parseSettings(json?: string | null): AssessmentSettings {
  if (!json) return { ...DEFAULT_SETTINGS };
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(json) }; } catch { return { ...DEFAULT_SETTINGS }; }
}

export interface QuestionRow {
  id: string; version_id: string; position: number; type: string; source_kind: string;
  media_asset_id: string | null; page_no: number | null; group_key: string | null; stem_text: string | null;
  points: number; options_json: string; correct_key: string | null; explanation: string | null; requires_manual: number;
}

export function getAssessment(assessmentId: string) {
  return get<any>(`SELECT * FROM assessments WHERE id = ?`, assessmentId);
}
export function getVersion(versionId: string) {
  return get<any>(`SELECT * FROM assessment_versions WHERE id = ?`, versionId);
}
export function questionsOf(versionId: string): QuestionRow[] {
  return all<QuestionRow>(`SELECT * FROM assessment_questions WHERE version_id = ? ORDER BY position, rowid`, versionId);
}
export function questionPages(questionId: string) {
  return all<any>(
    `SELECT qp.*, a.mime FROM assessment_question_pages qp JOIN media_assets a ON a.id = qp.asset_id
     WHERE qp.question_id = ? ORDER BY qp.position`, questionId
  );
}

export function createAssessment(opts: {
  courseId: string; teacherId: string; lectureId?: string | null; title: string; description?: string;
  kind?: string; templateKey?: string; settings?: Partial<AssessmentSettings>;
}): { assessmentId: string; versionId: string } {
  const assessmentId = id("asm");
  const versionId = id("asv");
  const now = nowIso();
  tx(() => {
    run(`INSERT INTO assessments (id, course_id, teacher_user_id, lecture_id, title, description, kind, template_key, status, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
      assessmentId, opts.courseId, opts.teacherId, opts.lectureId ?? null, opts.title, opts.description ?? "",
      opts.kind ?? "homework", opts.templateKey ?? "classic", "draft", now);
    run(`INSERT INTO assessment_versions (id, assessment_id, version_no, settings_json, note, created_by, created_at)
         VALUES (?,?,?,?,?,?,?)`,
      versionId, assessmentId, 1, JSON.stringify({ ...DEFAULT_SETTINGS, ...(opts.settings ?? {}) }), "النسخة الأولى", opts.teacherId, now);
    run(`UPDATE assessments SET current_version_id = ? WHERE id = ?`, versionId, assessmentId);
  });
  return { assessmentId, versionId };
}

/** رفع PDF: كل صفحة تصبح سؤالًا مستقلًا مرتبطًا بصورتها */
export function ingestPdfAsQuestions(versionId: string, assetId: string, range: { from?: number; to?: number } = {}): { created: number; skipped: number[]; total: number } {
  const asset = get<any>(`SELECT * FROM media_assets WHERE id = ?`, assetId);
  if (!asset) throw new Error("ملف PDF غير موجود.");
  const rendered = renderPdfPages(asset, "question");
  if (rendered.length === 0) throw new Error("لم يتم استخراج أي صفحة من الملف.");
  // المدى: المدرس بيختار من صفحة كام لصفحة كام، والباقي مايدخلش التقييم.
  const total = rendered.length;
  const from = Math.min(Math.max(1, range.from ?? 1), total);
  const to = Math.min(Math.max(from, range.to ?? total), total);
  const allPages = rendered.slice(from - 1, to);
  // الصفحة اللي مطلعش فيها أي حبر = الصفحة مش مقروءة عندنا (خط مش مدعوم غالبًا).
  // مش بنسجّل سؤال بصورة بيضاء، وبنقول للمدرس أنهي صفحة اتخطت.
  const ink = pdfPageInk(asset);
  const skipped: number[] = [];
  const pages = allPages.filter((_, i) => {
    const ratio = ink[i];
    if (ratio !== undefined && ratio < 0.0005) { skipped.push(i + 1); return false; }
    return true;
  });
  const existing = questionsOf(versionId);
  let position = existing.length;
  tx(() => {
    pages.forEach((page, idx) => {
      const qid = id("qst");
      position += 1;
      run(`INSERT INTO assessment_questions (id, version_id, position, type, source_kind, media_asset_id, page_no, options_json, points)
           VALUES (?,?,?,?,?,?,?,?,?)`,
        qid, versionId, position, "single", "pdf_page", page.id, idx + 1, JSON.stringify(OPTION_SETS.arabic), 1);
      run(`INSERT INTO assessment_question_pages (id, question_id, asset_id, page_no, position) VALUES (?,?,?,?,?)`,
        id("qpg"), qid, page.id, idx + 1, 0);
    });
  });
  return { created: pages.length, skipped, total };
}

export function addBlankQuestion(versionId: string, opts: { assetId?: string | null; stem?: string; type?: string } = {}) {
  const position = (questionsOf(versionId).at(-1)?.position ?? 0) + 1;
  const qid = id("qst");
  run(`INSERT INTO assessment_questions (id, version_id, position, type, source_kind, media_asset_id, options_json, points, stem_text)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    qid, versionId, position, opts.type ?? "single", opts.assetId ? "image" : "text", opts.assetId ?? null,
    JSON.stringify(OPTION_SETS.arabic), 1, opts.stem ?? null);
  if (opts.assetId) {
    run(`INSERT INTO assessment_question_pages (id, question_id, asset_id, page_no, position) VALUES (?,?,?,?,?)`, id("qpg"), qid, opts.assetId, null, 0);
  }
  return qid;
}

export function renumber(versionId: string) {
  questionsOf(versionId).forEach((q, i) => run(`UPDATE assessment_questions SET position = ? WHERE id = ?`, i + 1, q.id));
}

export function deleteQuestion(questionId: string) {
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ?`, questionId);
  if (!q) return;
  run(`DELETE FROM assessment_questions WHERE id = ?`, questionId);
  renumber(q.version_id);
}

export function mergeQuestions(keepId: string, mergeId: string) {
  const keep = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ?`, keepId);
  const merge = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ?`, mergeId);
  if (!keep || !merge || keep.version_id !== merge.version_id) throw new Error("لا يمكن دمج هذين السؤالين.");
  const pages = questionPages(mergeId);
  const startPos = (all<any>(`SELECT MAX(position) AS p FROM assessment_question_pages WHERE question_id = ?`, keepId)[0]?.p ?? -1) + 1;
  pages.forEach((p, i) =>
    run(`UPDATE assessment_question_pages SET question_id = ?, position = ? WHERE id = ?`, keepId, startPos + i, p.id)
  );
  run(`DELETE FROM assessment_questions WHERE id = ?`, mergeId);
  renumber(keep.version_id);
}

export function splitQuestion(questionId: string) {
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ?`, questionId);
  if (!q) throw new Error("السؤال غير موجود.");
  const pages = questionPages(questionId);
  if (pages.length < 2) throw new Error("السؤال له صفحة واحدة فقط، لا يمكن تقسيمه. أضف صفحة أولًا أو استخدم «إضافة سؤال».");
  const last = pages[pages.length - 1];
  const newId = id("qst");
  run(`INSERT INTO assessment_questions (id, version_id, position, type, source_kind, media_asset_id, page_no, options_json, points)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    newId, q.version_id, q.position + 0.5, q.type, q.source_kind, last.asset_id, last.page_no, q.options_json, q.points);
  run(`UPDATE assessment_question_pages SET question_id = ?, position = 0 WHERE id = ?`, newId, last.id);
  run(`UPDATE assessment_questions SET media_asset_id = ? WHERE id = ?`,
    questionPages(questionId)[0]?.asset_id ?? null, questionId);
  renumber(q.version_id);
  return newId;
}

export function moveQuestion(questionId: string, dir: -1 | 1) {
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ?`, questionId);
  if (!q) return;
  const list = questionsOf(q.version_id);
  const idx = list.findIndex((x) => x.id === questionId);
  const target = list[idx + dir];
  if (!target) return;
  run(`UPDATE assessment_questions SET position = ? WHERE id = ?`, target.position, q.id);
  run(`UPDATE assessment_questions SET position = ? WHERE id = ?`, q.position, target.id);
}

export function setCorrectKey(questionId: string, key: string, actorId?: string, reason = "") {
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ?`, questionId);
  if (!q) throw new Error("السؤال غير موجود.");
  run(`UPDATE assessment_questions SET correct_key = ? WHERE id = ?`, key || null, questionId);
  run(`INSERT INTO answer_key_history (id, question_id, old_key, new_key, actor_id, reason, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("akh"), questionId, q.correct_key, key || null, actorId ?? null, reason, nowIso());
}

export function updateSettings(versionId: string, settings: Partial<AssessmentSettings>) {
  const v = getVersion(versionId);
  const merged = { ...parseSettings(v?.settings_json), ...settings };
  run(`UPDATE assessment_versions SET settings_json = ? WHERE id = ?`, JSON.stringify(merged), versionId);
  try { run(`UPDATE assessment_versions SET settings_saved_at = ? WHERE id = ?`, nowIso(), versionId); } catch {}
  return merged;
}

export function validateForPublish(versionId: string): string[] {
  const qs = questionsOf(versionId);
  const errors: string[] = [];
  if (qs.length === 0) errors.push("لا يوجد أي سؤال في التقييم.");
  const missing = qs.filter((q) => !q.requires_manual && (!q.correct_key || q.correct_key.trim() === ""));
  if (missing.length) errors.push(`مفتاح الإجابة ناقص في ${countN(missing.length, "question")} (${missing.map((q) => `س${q.position}`).join("، ")}).`);
  const noSource = qs.filter((q) => !q.media_asset_id && !q.stem_text);
  if (noSource.length) errors.push(`${countN(noSource.length, "question")} بلا صورة أو نص.`);
  return errors;
}

export function publishAssessment(assessmentId: string, actorId: string) {
  const a = getAssessment(assessmentId);
  if (!a) throw new Error("التقييم غير موجود.");
  const versionId = a.current_version_id;
  const errors = validateForPublish(versionId);
  if (errors.length) return { ok: false as const, errors };
  run(`UPDATE assessments SET status = 'published', published_at = ? WHERE id = ?`, nowIso(), assessmentId);
  run(`INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, meta_json, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("aud"), actorId, "assessment.publish", "assessment", assessmentId, JSON.stringify({ versionId, questions: questionsOf(versionId).length }), nowIso());
  return { ok: true as const, errors: [] };
}

export function unpublishAssessment(assessmentId: string, actorId: string) {
  run(`UPDATE assessments SET status = 'draft' WHERE id = ?`, assessmentId);
  run(`INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, meta_json, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("aud"), actorId, "assessment.unpublish", "assessment", assessmentId, "{}", nowIso());
}

/** نسخة جديدة للتعديل: محاولات الطلاب القديمة تبقى على نسختها */
export function startNewVersion(assessmentId: string, actorId: string) {
  const a = getAssessment(assessmentId);
  const cur = getVersion(a.current_version_id);
  const qs = questionsOf(cur.id);
  const versionId = id("asv");
  tx(() => {
    run(`INSERT INTO assessment_versions (id, assessment_id, version_no, settings_json, note, created_by, created_at) VALUES (?,?,?,?,?,?,?)`,
      versionId, assessmentId, cur.version_no + 1, cur.settings_json, `نسخة ${cur.version_no + 1}`, actorId, nowIso());
    qs.forEach((q) => {
      const nq = id("qst");
      run(`INSERT INTO assessment_questions (id, version_id, position, type, source_kind, media_asset_id, page_no, group_key, stem_text, points, options_json, correct_key, explanation, requires_manual)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        nq, versionId, q.position, q.type, q.source_kind, q.media_asset_id, q.page_no, q.group_key, q.stem_text, q.points,
        q.options_json, q.correct_key, q.explanation, q.requires_manual);
      questionPages(q.id).forEach((p) =>
        run(`INSERT INTO assessment_question_pages (id, question_id, asset_id, page_no, position) VALUES (?,?,?,?,?)`, id("qpg"), nq, p.asset_id, p.page_no, p.position)
      );
    });
    run(`UPDATE assessments SET current_version_id = ?, status = 'draft' WHERE id = ?`, versionId, assessmentId);
  });
  return versionId;
}

export function startAttempt(studentId: string, assessmentId: string) {
  const a = getAssessment(assessmentId);
  if (!a || a.status !== "published") throw new Error("هذا التقييم غير متاح الآن.");
  const version = getVersion(a.current_version_id);
  const settings = parseSettings(version.settings_json);
  if (settings.opens_at && Date.now() < new Date(settings.opens_at).getTime()) throw new Error("لم يبدأ وقت هذا التقييم بعد.");
  // آخر موعد للتسليم: لو عدّى ومفيش سماح بالتأخير، مفيش بدء محاولة جديدة.
  if (settings.closes_at && !settings.allow_late && whenPassed(settings.closes_at)) {
    throw new Error("انتهى موعد هذا التقييم.");
  }
  const existing = all<any>(
    `SELECT * FROM assessment_attempts WHERE assessment_id = ? AND student_user_id = ? ORDER BY attempt_no`, assessmentId, studentId
  );
  const inProgress = existing.find((x) => x.status === "in_progress");
  if (inProgress) return inProgress;
  if (existing.length >= settings.attempts_allowed) throw new Error("استهلكت عدد المحاولات المسموح بها.");
  const attemptId = id("att");
  run(`INSERT INTO assessment_attempts (id, assessment_id, version_id, student_user_id, attempt_no, status, started_at)
       VALUES (?,?,?,?,?,?,?)`,
    attemptId, assessmentId, version.id, studentId, existing.length + 1, "in_progress", nowIso());
  return get<any>(`SELECT * FROM assessment_attempts WHERE id = ?`, attemptId);
}

/** رفع صورة إجابة سؤال مقالي: الملف في التخزين، والسطر في student_answers. */
/** حذف صورة من إجابة الطالب: بيشيل الصف ويرجّع باقي الصور بترتيبها. */
export function deleteAnswerImage(attemptId: string, studentId: string, questionId: string, assetId: string) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ? AND student_user_id = ?`, attemptId, studentId);
  if (!attempt) throw new Error("المحاولة غير موجودة.");
  if (attempt.status !== "in_progress") throw new Error("تم تسليم هذه المحاولة ولا يمكن تعديلها.");
  run(`DELETE FROM student_answer_images WHERE attempt_id = ? AND question_id = ? AND asset_id = ?`, attemptId, questionId, assetId);
  const rest = answerImagesOf(attemptId, questionId);
  const first = rest[0]?.asset_id ?? null;
  run(`UPDATE student_answers SET answer_asset_id = ?, updated_at = ? WHERE attempt_id = ? AND question_id = ?`, first, nowIso(), attemptId, questionId);
  return { ok: true as const, remaining: rest };
}

/** كل صور إجابة سؤال، بترتيب الرفع. */
export function answerImagesOf(attemptId: string, questionId: string) {
  try {
    return all<any>(
      `SELECT asset_id, position FROM student_answer_images
        WHERE attempt_id = ? AND question_id = ? ORDER BY position`, attemptId, questionId);
  } catch { return []; }
}

export function saveAnswerImage(attemptId: string, studentId: string, questionId: string, buf: Buffer, originalName?: string) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ? AND student_user_id = ?`, attemptId, studentId);
  if (!attempt) throw new Error("المحاولة غير موجودة.");
  if (attempt.status !== "in_progress") throw new Error("تم تسليم هذه المحاولة ولا يمكن تعديلها.");
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ? AND version_id = ?`, questionId, attempt.version_id);
  if (!q) throw new Error("السؤال لا يخص هذه المحاولة.");
  if (!q.requires_manual) throw new Error("السؤال ده مش مقالي.");
  // سياسة course: المدرس اللي بيدير الكورس يقدر يفتح صورة الإجابة للتصحيح.
  const courseId = get<any>(`SELECT a.course_id FROM assessments a JOIN assessment_attempts at ON at.assessment_id = a.id WHERE at.id = ?`, attemptId)?.course_id ?? null;
  const asset = saveBuffer(buf, { ownerId: studentId, policy: "course", courseId, originalName });
  if (asset.kind !== "image") throw new Error("الملف لازم يكون صورة.");
  // مفيش حد لعدد الصور: كل صورة بتتسجل بترتيبها، وأول صورة بتتحفظ كمان في
  // answer_asset_id عشان التصحيح والوصول القديم يفضلوا شغالين.
  const last = get<any>(`SELECT COALESCE(MAX(position), 0) AS p FROM student_answer_images WHERE attempt_id = ? AND question_id = ?`, attemptId, questionId);
  const position = Number(last?.p ?? 0) + 1;
  run(`INSERT INTO student_answer_images (id, attempt_id, question_id, asset_id, position, created_at) VALUES (?,?,?,?,?,?)`,
    id("simg"), attemptId, questionId, asset.id, position, nowIso());
  const existing = get<any>(`SELECT id, answer_asset_id FROM student_answers WHERE attempt_id = ? AND question_id = ?`, attemptId, questionId);
  if (existing) {
    run(`UPDATE student_answers SET answer_asset_id = COALESCE(answer_asset_id, ?), updated_at = ? WHERE id = ?`, asset.id, nowIso(), existing.id);
  } else {
    run(`INSERT INTO student_answers (id, attempt_id, question_id, selected_json, answer_asset_id, updated_at) VALUES (?,?,?,?,?,?)`,
      id("ans"), attemptId, questionId, "[]", asset.id, nowIso());
  }
  return { ok: true as const, assetId: asset.id, position };
}

export function saveAnswer(attemptId: string, studentId: string, questionId: string, selected: string[]) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ? AND student_user_id = ?`, attemptId, studentId);
  if (!attempt) throw new Error("المحاولة غير موجودة.");
  if (attempt.status !== "in_progress") throw new Error("تم تسليم هذه المحاولة ولا يمكن تعديلها.");
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ? AND version_id = ?`, questionId, attempt.version_id);
  if (!q) throw new Error("السؤال لا يخص هذه المحاولة.");
  const clean = selected.filter((s) => LETTERS.includes(s));
  const existing = get<any>(`SELECT id FROM student_answers WHERE attempt_id = ? AND question_id = ?`, attemptId, questionId);
  if (existing) {
    run(`UPDATE student_answers SET selected_json = ?, updated_at = ? WHERE id = ?`, JSON.stringify(clean), nowIso(), existing.id);
  } else {
    run(`INSERT INTO student_answers (id, attempt_id, question_id, selected_json, updated_at) VALUES (?,?,?,?,?)`,
      id("ans"), attemptId, questionId, JSON.stringify(clean), nowIso());
  }
  return { ok: true as const, answered: clean.length > 0 };
}

/** إجابة مكتوبة على سؤال مقالي: بتتخزن في selected_json كنص واحد. */
export function saveWrittenAnswer(attemptId: string, studentId: string, questionId: string, text: string, typedAt?: string | null) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ? AND student_user_id = ?`, attemptId, studentId);
  if (!attempt) throw new Error("المحاولة غير موجودة.");
  if (attempt.status !== "in_progress") throw new Error("تم تسليم هذه المحاولة ولا يمكن تعديلها.");
  const q = get<QuestionRow>(`SELECT * FROM assessment_questions WHERE id = ? AND version_id = ?`, questionId, attempt.version_id);
  if (!q) throw new Error("السؤال لا يخص هذه المحاولة.");
  if (!q.requires_manual) throw new Error("السؤال ده مش مقالي.");
  const clean = String(text ?? "").replace(/\r/g, "").trim().slice(0, 4000);
  // إجابة بتوصل بعد ما وقت الامتحان خلص: بتتحفظ (عشان ما يضيعش نص الطالب)، بس المحاولة بتتعلّم
  // «متأخرة» ويتسجل في التدقيق، فمفيش وقت إضافي بيحصّل من غير ما حد يعرف.
  const ver = get<any>(`SELECT settings_json FROM assessment_versions WHERE id = ?`, attempt.version_id);
  const set = parseSettings(ver?.settings_json);
  const kindRow = get<any>(`SELECT a.kind AS kind FROM assessments a JOIN assessment_versions v ON v.assessment_id = a.id WHERE v.id = ?`, attempt.version_id);
  if ((kindRow?.kind ?? "homework") === "exam" && set.time_limit_min) {
    const deadline = new Date(attempt.started_at).getTime() + set.time_limit_min * 60000;
    if (Date.now() > deadline) {
      // وقت آخر حرف بترسله الصفحة مع الإجابة. لو اتكتب قبل انتهاء الوقت والسيرفر استلمه بعده،
      // السبب «النت قطع» مش «الطالب اتأخر» — والفرق ده بيظهر للمدرس.
      const typed = typedAt ? new Date(typedAt).getTime() : NaN;
      const typedOnTime = Number.isFinite(typed) && typed <= deadline && typed >= new Date(attempt.started_at).getTime();
      try {
        run(`UPDATE assessment_attempts SET is_late = 1, late_reason = ? WHERE id = ?`, typedOnTime ? "network" : "timeout", attemptId);
      } catch {
        run(`UPDATE assessment_attempts SET is_late = 1 WHERE id = ?`, attemptId);
      }
      audit(studentId, typedOnTime ? "attempt.late_save_network" : "attempt.late_answer_save", "attempt", attemptId, { questionId, typedAt: typedAt ?? null });
    }
  }
  const stored = JSON.stringify(clean ? [clean] : []);
  const existing = get<any>(`SELECT id FROM student_answers WHERE attempt_id = ? AND question_id = ?`, attemptId, questionId);
  if (existing) {
    run(`UPDATE student_answers SET selected_json = ?, updated_at = ? WHERE id = ?`, stored, nowIso(), existing.id);
  } else {
    run(`INSERT INTO student_answers (id, attempt_id, question_id, selected_json, updated_at) VALUES (?,?,?,?,?)`,
      id("ans"), attemptId, questionId, stored, nowIso());
  }
  return { ok: true as const, answered: !!clean };
}

function sameSet(a: string[], b: string[]) {
  const x = [...new Set(a)].sort().join(",");
  const y = [...new Set(b)].sort().join(",");
  return x === y && x !== "";
}

export function gradeAttempt(attemptId: string, actorId?: string | null) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ?`, attemptId);
  if (!attempt) throw new Error("المحاولة غير موجودة.");
  const version = getVersion(attempt.version_id);
  const settings = parseSettings(version.settings_json);
  const qs = questionsOf(attempt.version_id);
  const answers = all<any>(`SELECT * FROM student_answers WHERE attempt_id = ?`, attemptId);
  let score = 0, max = 0, correct = 0, wrong = 0, unanswered = 0, pendingManual = 0;
  for (const q of qs) {
    max += q.points;
    const ans = answers.find((a) => a.question_id === q.id);
    let selected: string[] = [];
    try { selected = JSON.parse(ans?.selected_json ?? "[]"); } catch { selected = []; }
    if (q.requires_manual) {
      // المقالي بيتحسب بانتظار التصحيح بس لو فيه نص أو صورة. الفاضي «لم تجب» ودرجته صفر.
      const hasImages = answerImagesOf(attemptId, q.id).length > 0;
      if (selected.length > 0 || hasImages) { pendingManual += 1; continue; }
      unanswered += 1;
      if (ans) run(`UPDATE student_answers SET is_correct = 0, awarded_points = 0 WHERE id = ?`, ans.id);
      continue;
    }
    if (selected.length === 0) {
      unanswered += 1;
      if (ans) run(`UPDATE student_answers SET is_correct = 0, awarded_points = 0 WHERE id = ?`, ans.id);
      continue;
    }
    const ok = sameSet(selected, (q.correct_key ?? "").split(",").filter(Boolean));
    if (ok) { correct += 1; score += q.points; } else { wrong += 1; }
    if (ans) run(`UPDATE student_answers SET is_correct = ?, awarded_points = ? WHERE id = ?`, ok ? 1 : 0, ok ? q.points : 0, ans.id);
  }
  if (settings.late_penalty_percent > 0 && attempt.is_late) {
    score = score * (1 - settings.late_penalty_percent / 100);
  }
  const status = pendingManual > 0 ? "submitted" : "graded";
  run(`UPDATE assessment_attempts SET score = ?, max_score = ?, correct_count = ?, wrong_count = ?, unanswered_count = ?, status = ?, graded_at = ? WHERE id = ?`,
    score, max, correct, wrong, unanswered, status, status === "graded" ? nowIso() : null, attemptId);
  run(`INSERT INTO grading_records (id, attempt_id, graded_by, kind, awarded_points, note, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("grd"), attemptId, actorId ?? null, "auto", score, `تصحيح آلي: ${correct} صحيح، ${wrong} خطأ، ${unanswered} بلا إجابة`, nowIso());
  return { score, max, correct, wrong, unanswered, pendingManual, status };
}

export function submitAttempt(attemptId: string, studentId: string) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ? AND student_user_id = ?`, attemptId, studentId);
  if (!attempt) throw new Error("المحاولة غير موجودة.");
  if (attempt.status !== "in_progress") throw new Error("تم تسليم هذه المحاولة بالفعل.");
  const version = getVersion(attempt.version_id);
  const settings = parseSettings(version.settings_json);
  // الوقت المحدد بيتطبق على الامتحانات بس. الواجب مبيتقفلش على الطالب لو الوقت عدّى.
  const kindRow = get<any>(`SELECT a.kind AS kind FROM assessments a JOIN assessment_versions v ON v.assessment_id = a.id WHERE v.id = ?`, attempt.version_id);
  const timed = (kindRow?.kind ?? "homework") === "exam";
  const deadline = timed && settings.time_limit_min ? new Date(attempt.started_at).getTime() + settings.time_limit_min * 60000 : null;
  // التأخير إما وقت الحل خلص، أو آخر موعد للتقييم عدّى.
  const pastClose = whenPassed(settings.closes_at);
  const late = (deadline !== null && Date.now() > deadline) || pastClose;
  if (late && !settings.allow_late) throw new Error(pastClose ? "انتهى موعد التقييم ولم يُسمح بالتسليم المتأخر." : "انتهى وقت الحل ولم يُسمح بالتسليم المتأخر.");
  run(`UPDATE assessment_attempts SET submitted_at = ?, is_late = ? WHERE id = ?`, nowIso(), late ? 1 : 0, attemptId);
  // السؤال المقالي اللي الطالب مسلّمش فيه صورة: بنسجّل صف إجابة فاضي،
  // عشان المدرس يقدر يحفظ له صفر، والمحاولة تقفل بدل ما تفضل «تم التسليم» للأبد.
  const manualQs = all<any>(
    `SELECT id FROM assessment_questions WHERE version_id = ? AND requires_manual = 1`, attempt.version_id);
  for (const q of manualQs) {
    const has = get<any>(`SELECT id FROM student_answers WHERE attempt_id = ? AND question_id = ?`, attemptId, q.id);
    if (!has) {
      run(`INSERT INTO student_answers (id, attempt_id, question_id, selected_json, is_correct, awarded_points, updated_at)
           VALUES (?,?,?,'[]',NULL,NULL,?)`, id("ans"), attemptId, q.id, nowIso());
    }
  }
  const result = gradeAttempt(attemptId);
  const assessment = getAssessment(attempt.assessment_id);
  const percent = result.max ? (result.score / result.max) * 100 : 0;
  awardPoints(studentId, assessment.course_id, 10, "homework_submitted", "attempt", attemptId, "تسليم تقييم");
  if (percent >= 100) awardPoints(studentId, assessment.course_id, 20, "full_score", "attempt_full", attemptId, "درجة كاملة");
  if (percent >= settings.pass_percent) awardPoints(studentId, assessment.course_id, 15, "exam_passed", "attempt_pass", attemptId, "اجتياز تقييم");
  notify(studentId, "result", `نتيجتك في «${assessment.title}»`,
    `${ar(result.correct)} إجابة صحيحة من ${ar(result.max)}.`, `/app/student/results/${attemptId}`);
  if (settings.notify_parent) {
    // الدرجة مش بتطلع لولي الأمر قبل ميعاد ظهورها للطالب، إعداد المدرس بيحكم الاتنين.
    const vis = resultVisibility(settings, "submitted");
    // الإشعار بيتحوّل لولي الأمر المؤكَّد بس، ولو الطالب قافل مشاركة تقدّمه مفيش إشعار.
    const parents = sharesProgress(studentId)
      ? verifiedParentsOf(studentId).map((pid: string) => ({ parent_user_id: pid }))
      : [];
    const student = get<any>(`SELECT full_name FROM users WHERE id = ?`, studentId);
    for (const p of parents) {
      notify(p.parent_user_id, "result", `نتيجة جديدة لـ ${student?.full_name ?? "ابنك"}`,
        vis.showScore
          ? `«${assessment.title}»: ${ar(result.correct)} إجابة صحيحة، الدرجة ${ar(result.score)} من ${ar(result.max)}.`
          : `«${assessment.title}»: تم التسليم والتصحيح. ${vis.hint ?? "الدرجة هتظهر قريبًا"}.`,
        `/app/parent/results/${attemptId}`);
    }
  }
  return result;
}

/** ترتيب الأسئلة كما هيظهر للطالب في المحاولة. عشوائي = خلطة ثابتة مربوطة بالمحاولة نفسها. */
export function questionsForAttempt<T extends { id: string; position: number }>(qs: T[], orderMode: string, attemptId: string): T[] {
  if (orderMode !== "random") return qs;
  const seedOf = (v: string) => {
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) { h ^= v.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  return [...qs].sort((a, b) => seedOf(attemptId + a.id) - seedOf(attemptId + b.id));
}

export function attemptDetail(attemptId: string) {
  const attempt = get<any>(`SELECT * FROM assessment_attempts WHERE id = ?`, attemptId);
  if (!attempt) return null;
  const assessment = getAssessment(attempt.assessment_id);
  const version = getVersion(attempt.version_id);
  const settings = parseSettings(version.settings_json);
  const qs = questionsOf(attempt.version_id);
  const answers = all<any>(`SELECT * FROM student_answers WHERE attempt_id = ?`, attemptId);
  const ordered = questionsForAttempt(qs, settings.order_mode, attemptId);
  const questions = ordered.map((q, idx) => {
    const ans = answers.find((a) => a.question_id === q.id);
    let selected: string[] = [];
    try { selected = JSON.parse(ans?.selected_json ?? "[]"); } catch { selected = []; }
    return { ...q, shown_no: idx + 1, pages: questionPages(q.id), selected, is_correct: ans?.is_correct ?? null, awarded_points: ans?.awarded_points ?? null, answer_asset_id: ans?.answer_asset_id ?? null, answer_text: q.requires_manual ? (selected[0] ?? null) : null, answer_images: answerImagesOf(attemptId, q.id) };
  });
  // درجات التصحيح اليدوي لكل سؤال، بتتعرض في صفحة النتيجة جوه نفس الصفحة.
  const manualGrades = all<any>(
    `SELECT g.id, g.awarded_points, g.note, g.created_at, q.position, q.points
       FROM grading_records g LEFT JOIN assessment_questions q ON q.id = g.question_id
      WHERE g.attempt_id = ? AND g.kind = 'manual'
      ORDER BY q.position`, attemptId
  );
  return { attempt, assessment, version, settings, questions, manualGrades };
}

export function regradeVersion(assessmentId: string, versionId: string, actorId: string, reason: string) {
  const attempts = all<any>(`SELECT * FROM assessment_attempts WHERE version_id = ?`, versionId);
  const before: any[] = [];
  for (const a of attempts) {
    if (a.status === "in_progress") continue;
    before.push({ attemptId: a.id, score: a.score, max: a.max_score });
    gradeAttempt(a.id, actorId);
  }
  run(`INSERT INTO regrading_events (id, assessment_id, version_id, actor_id, reason, affected_attempts, before_json, after_json, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    id("rgr"), assessmentId, versionId, actorId, reason, before.length, JSON.stringify(before), "{}", nowIso());
  run(`INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, meta_json, created_at) VALUES (?,?,?,?,?,?,?)`,
    id("aud"), actorId, "assessment.regrade", "assessment", assessmentId, JSON.stringify({ versionId, affected: before.length, reason }), nowIso());
  return before.length;
}

/**
 * مسار اللصق اليدوي: المدرس بيلزق نص الامتحان كامل، وإحنا بنقسّمه لأسئلة.
 * بنمشي على السطور: سطر بيبدأ برقم = سؤال جديد، وسطر بيبدأ بحرف/رقم = اختيار،
 * وأي سطر تاني بيكمّل اللي قبله. مفيش استخراج نص من PDF هنا، فمفيش حروف مقلوبة.
 */
export function parsePastedQuestions(raw: string): { stem: string; options: string[] }[] {
  const lines = String(raw ?? "").replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  const isQuestionStart = (l: string) => /^[(]?\d{1,3}\s*[)\].\-:]/.test(l) || /^س\s*\d{1,3}/.test(l);
  const optionLine = /^[(]?([أ-يa-dA-D]|[1-4])\s*[)\].\-:]\s*(.+)$/;
  const out: { stem: string; options: string[] }[] = [];
  let cur: { stem: string; options: string[] } | null = null;
  const flush = () => { if (cur && (cur.stem || cur.options.length)) out.push(cur); };
  for (const l of lines) {
    if (isQuestionStart(l)) {
      flush();
      cur = { stem: l.replace(/^[(]?\d{1,3}\s*[)\].\-:]\s*/, "").replace(/^س\s*\d{1,3}\s*[:.\-]?\s*/, ""), options: [] };
      continue;
    }
    if (!cur) cur = { stem: "", options: [] };
    const m = l.match(optionLine);
    if (m) { cur.options.push(m[2].trim()); continue; }
    if (cur.options.length) cur.options[cur.options.length - 1] = `${cur.options[cur.options.length - 1]} ${l}`.trim();
    else cur.stem = cur.stem ? `${cur.stem} ${l}`.trim() : l;
  }
  flush();
  return out;
}

/** بيدخل الأسئلة المقسومة على نسخة التقييم. الاختيارات بتتخزن كنصها، مش حروف. */
export function ingestPastedQuestions(versionId: string, raw: string): number {
  const parsed = parsePastedQuestions(raw);
  if (parsed.length === 0) return 0;
  let position = questionsOf(versionId).length;
  tx(() => {
    for (const q of parsed) {
      position += 1;
      const opts = q.options.length >= 2 ? q.options.slice(0, 6) : OPTION_SETS.arabic;
      run(`INSERT INTO assessment_questions (id, version_id, position, type, source_kind, options_json, points, stem_text)
           VALUES (?,?,?,?,?,?,?,?)`,
        id("qst"), versionId, position, "single", "text", JSON.stringify(opts), 1, q.stem || null);
    }
  });
  return parsed.length;
}
