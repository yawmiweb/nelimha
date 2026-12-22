import fs from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { db, run, get, all, id, nowIso } from "../src/lib/db.ts";
import { hashPassword } from "../src/lib/password.ts";
import { saveBuffer } from "../src/lib/media.ts";
import {
  createAssessment, ingestPdfAsQuestions, addBlankQuestion, setCorrectKey,
  publishAssessment, startAttempt, saveAnswer, submitAttempt,
} from "../src/lib/assessment.ts";
import { notify, audit } from "../src/lib/system.ts";
import { ADMIN_IDENTITY } from "../src/brand/config.ts";

// كلمة مرور الحسابات التجريبية من الإعدادات، ولو مش موجودة بنولّد واحدة عشوائية
// ومش بنطبعها: البذور بتشتغل عادي من غير أي كلمة مرور مكتوبة في الكود.
const PW = hashPassword(process.env.DEMO_PASSWORD || randomBytes(18).toString("base64url"));
const day = 864e5;
const at = (offsetDays = 0, hours = 0) => new Date(Date.now() + offsetDays * day + hours * 3600e3).toISOString();

/* ---------- المخطط ---------- */
// البذور بتشتغل على ملف محلي فاضي وقت بناء الصورة، فبنعمل المخطط كامل مرة واحدة.
{
  const Database = require("libsql");
  const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const conn = new Database(dbPath);
  conn.exec(fs.readFileSync(path.join(process.cwd(), "src", "lib", "schema.sql"), "utf8"));
  conn.close();
}

/* ---------- تفريغ قاعدة البيانات ---------- */
// بنمسح كل الجداول قبل البذر. المسح بيتكرر أكتر من مرة لأن قيود المفاتيح
// بتمنع ترتيب مسح واحد ينجح على قاعدة فيها بيانات جزئية (زي Turso).
if (process.env.SEED_FRESH !== "1") {
  const tables = all<any>(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`);
  for (let pass = 0; pass < 3; pass++) {
    for (const t of tables) {
      try { run(`DELETE FROM "${t.name}"`); } catch { /* قيد مفاتيح — هنعيد في اللفة اللي بعدها */ }
    }
  }
}

/* ---------- إعدادات أساسية قبل رفع الملفات ---------- */
// المساحة المجانية للمدرس: من غيرها أول رفع في البذور بيفشل لأن الكوتا بتقرا صفر
// على أي قاعدة جديدة (الإعداد ده بيتظبط يدوي على قاعدة الإنتاج).
run(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?,?)`, "storage_free_gb", "2");

/* ---------- أدوار ---------- */
const ROLES: [string, string, string][] = [
  ["student", "طالب", "حساب طالب ثانوي"],
  ["parent", "ولي أمر", "متابعة الأبناء والنتائج"],
  ["teacher", "مدرس", "إنشاء الكورسات والتقييمات"],
  ["teacher_team", "فريق المدرس", "صلاحيات محددة يمنحها المدرس"],
  ["admin", "إدارة نِلِمّها", "مراجعة واعتماد وإدارة المنصة"],
  ["support", "دعم نِلِمّها", "تذاكر الدعم المركزي"],
];
for (const [key, name, desc] of ROLES) run(`INSERT INTO roles (key, name_ar, description) VALUES (?,?,?)`, key, name, desc);

/* ---------- الكتالوج التعليمي ---------- */
function system(key: string, name: string, sort: number) {
  const sid = `sys_${key}`;
  run(`INSERT INTO education_systems (id, key, name_ar, sort) VALUES (?,?,?,?)`, sid, key, name, sort);
  const yid = `yr_${key}_2627`;
  run(`INSERT INTO academic_years (id, system_id, label, is_current) VALUES (?,?,?,1)`, yid, sid, "2026 / 2027");
  return { sid, yid };
}
const sec = system("general_secondary", "الثانوية العامة", 1);
const bac = system("egyptian_baccalaureate", "البكالوريا المصرية", 2);
const azhar = system("azhar_secondary", "الثانوية الأزهرية", 3);
const azharBac = system("azhar_baccalaureate", "البكالوريا الأزهرية", 4);

function grade(sys: { sid: string }, n: number, name: string) {
  const gid = `grd_${sys.sid}_${n}`;
  run(`INSERT INTO grade_levels (id, system_id, name_ar, sort) VALUES (?,?,?,?)`, gid, sys.sid, name, n);
  return gid;
}
function branch(gid: string, n: number, name: string) {
  const bid = `brn_${gid}_${n}`;
  run(`INSERT INTO branches (id, grade_level_id, name_ar, sort) VALUES (?,?,?,?)`, bid, gid, name, n);
  return bid;
}
function subject(sys: { sid: string }, key: string, name: string, sort: number) {
  const sid = `sub_${key}`;
  run(`INSERT INTO subjects (id, system_id, name_ar, code, sort) VALUES (?,?,?,?,?)`, sid, sys.sid, name, key, sort);
  return sid;
}

const g1 = grade(sec, 1, "الصف الأول الثانوي");
const g2 = grade(sec, 2, "الصف الثاني الثانوي");
const g3 = grade(sec, 3, "الصف الثالث الثانوي");
branch(g1, 1, "عام");
branch(g2, 1, "علمي");
branch(g2, 2, "أدبي");
const brSci = branch(g3, 1, "علمي علوم");
const brMath = branch(g3, 2, "علمي رياضة");
branch(g3, 3, "أدبي");

const b1 = grade(bac, 1, "الصف الأول الثانوي (البكالوريا)");
const b2 = grade(bac, 2, "الصف الثاني الثانوي (البكالوريا)");
const b3 = grade(bac, 3, "الصف الثالث الثانوي (البكالوريا)");
["مسار الطب وعلوم الحياة", "مسار الهندسة وعلوم الحاسب", "مسار الأعمال", "مسار الآداب والفنون"].forEach((t, i) => branch(b3, i + 1, t));
branch(b2, 1, "مسار عام");

const z1 = grade(azhar, 1, "الصف الأول الثانوي الأزهري");
const z2 = grade(azhar, 2, "الصف الثاني الثانوي الأزهري");
const z3 = grade(azhar, 3, "الصف الثالث الثانوي الأزهري");
branch(z3, 1, "أدبي");
branch(z3, 2, "علمي");

const zb1 = grade(azharBac, 1, "الصف الأول الثانوي (البكالوريا الأزهرية)");
const zb2 = grade(azharBac, 2, "الصف الثاني الثانوي (البكالوريا الأزهرية)");
const zb3 = grade(azharBac, 3, "الصف الثالث الثانوي (البكالوريا الأزهرية)");
branch(zb3, 1, "مسار شرعي");
branch(zb3, 2, "مسار علمي");

const subMath = subject(sec, "math", "الرياضيات", 1);
const subMathPure = subject(sec, "math_pure", "الرياضيات البحتة", 2);
const subMathApp = subject(sec, "math_app", "الرياضيات التطبيقية", 3);
const subPhysics = subject(sec, "physics", "الفيزياء", 4);
const subChem = subject(sec, "chemistry", "الكيمياء", 5);
const subBio = subject(sec, "biology", "الأحياء", 6);
const subArabic = subject(sec, "arabic", "اللغة العربية", 7);
const subEnglish = subject(sec, "english", "اللغة الإنجليزية", 8);
const subHistory = subject(sec, "history", "التاريخ", 9);
const subGeo = subject(sec, "geography", "الجغرافيا", 10);
const subPhilo = subject(sec, "philosophy", "الفلسفة والمنطق", 11);
const subPsych = subject(sec, "psychology", "علم النفس والاجتماع", 12);
subject(bac, "bac_math", "الرياضيات", 1);
subject(bac, "bac_bio", "علوم الحياة", 2);
subject(azhar, "azh_fiqh", "الفقه", 1);
subject(azhar, "azh_arabic", "اللغة العربية", 2);
subject(azharBac, "azhb_quran", "القرآن الكريم", 1);

/* ---------- مستخدمون ---------- */
function user(o: { id: string; name: string; phone: string; email: string; roles: [string, string?, string?][] }) {
  run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, phone_verified_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    o.id, o.phone, o.email, PW, o.name, "active", at(-20), at(-20));
  for (const [role, scopeType, scopeId] of o.roles) {
    run(`INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?,?,?,?,?)`,
      o.id, role, scopeType ?? "global", scopeId ?? null, at(-20));
  }
  return o.id;
}

const uAdmin = user({ id: "usr_admin", name: ADMIN_IDENTITY.name, phone: ADMIN_IDENTITY.phone, email: ADMIN_IDENTITY.email, roles: [["admin"]] });
const uSupport = user({ id: "usr_support", name: "فريق دعم نِلِمّها", phone: "01000000098", email: "support@demo.nelimha.app", roles: [["support"]] });
const uTeacher = user({ id: "usr_teacher", name: "أ. محمود الشريف", phone: "01000000010", email: "teacher@demo.nelimha.app", roles: [["teacher"]] });
const uTeacher2 = user({ id: "usr_teacher2", name: "أ. هدى منصور", phone: "01000000011", email: "teacher2@demo.nelimha.app", roles: [["teacher"]] });
const uTeam = user({ id: "usr_team", name: "أ. أحمد فؤاد", phone: "01000000012", email: "team@demo.nelimha.app", roles: [["teacher_team", "teacher", "usr_teacher"]] });
const uStudent = user({ id: "usr_student", name: "يوسف حمدي", phone: "01000000001", email: "student@demo.nelimha.app", roles: [["student"]] });
const uStudent2 = user({ id: "usr_student2", name: "مريم سامي", phone: "01000000002", email: "student2@demo.nelimha.app", roles: [["student"]] });
const uStudent3 = user({ id: "usr_student3", name: "كريم فتحي", phone: "01000000003", email: "student3@demo.nelimha.app", roles: [["student"]] });
const uParent = user({ id: "usr_parent", name: "سامي حمدي", phone: "01000000009", email: "parent@demo.nelimha.app", roles: [["parent"]] });

/* ---------- ملفات المدرس/الأكاديمية ---------- */
run(`INSERT INTO teacher_profiles (user_id, display_name, headline, bio, governorate, specialty, years_experience, youtube_channel, sample_video_url, status, is_verified, theme_key, accent_color, submitted_at, reviewed_at, reviewed_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  uTeacher, "أ. محمود الشريف", "مدرس الرياضيات للثانوية العامة، التفاضل والتكامل",
  "١٢ سنة في تدريس الرياضيات للثانوية العامة. الشرح من الأساس، وتدريب على نمط الامتحان، ومتابعة أسبوعية لكل طالب.",
  "القاهرة", "الرياضيات", 12, "https://www.youtube.com/@3blue1brown", "https://www.youtube.com/watch?v=WUvTyaaNkzM",
  "approved", 1, "clean", "#8859FF", at(-40), at(-38), uAdmin);
run(`INSERT INTO teacher_profiles (user_id, display_name, headline, bio, governorate, specialty, years_experience, status, theme_key, accent_color, submitted_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  uTeacher2, "أ. هدى منصور", "مدرسة الفيزياء للثانوية العامة", "خبرة ٧ سنوات في تدريس الفيزياء، أسلوب مبني على التجربة والفهم قبل الحفظ.",
  "الجيزة", "الفيزياء", 7, "pending", "fresh", "#8859FF", at(-2));
run(`INSERT INTO teacher_team_members (id, teacher_user_id, user_id, role_title, permissions_json, status, created_at) VALUES (?,?,?,?,?,?,?)`,
  id("tm"), uTeacher, uTeam, "مسؤول التصحيح والامتحانات", JSON.stringify(["grading", "exams", "content"]), "active", at(-25));
const supportChannels: [string, string, string][] = [
  ["whatsapp", "واتساب دعم المدرس", "https://wa.me/201000000010"],
  ["telegram", "جروب التليجرام", "https://t.me/nelimha_demo"],
  ["hours", "مواعيد الدعم", "السبت إلى الخميس، ٤ عصرًا حتى ٩ مساءً"],
  ["rules", "قواعد التواصل", "الأسئلة العلمية في المجتمع أو داخل المحاضرة، والاستفسارات الخاصة في تذكرة دعم."],
];
for (const [kind, label, value] of supportChannels) {
  run(`INSERT INTO teacher_support_channels (id, teacher_user_id, kind, label, value, is_public, created_at) VALUES (?,?,?,?,?,1,?)`,
    id("ch"), uTeacher, kind, label, value, at(-30));
}

/* ---------- ملفات الطلاب ---------- */
function studentProfile(uid: string, opts: { status: string; grade: string; branch: string; subjects: string[]; guardian?: string }) {
  run(`INSERT INTO student_profiles (user_id, education_system_id, academic_year_id, grade_level_id, branch_id, guardian_phone, status, submitted_at, reviewed_at, reviewed_by, decision_note)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    uid, sec.sid, sec.yid, opts.grade, opts.branch, opts.guardian ?? "01000000009", opts.status,
    at(-15), opts.status === "approved" ? at(-14) : null, opts.status === "approved" ? uAdmin : null,
    opts.status === "approved" ? "تم التحقق من البيانات." : null);
  for (const s of opts.subjects) run(`INSERT OR IGNORE INTO student_subjects (student_user_id, subject_id) VALUES (?,?)`, uid, s);
}
studentProfile(uStudent, { status: "approved", grade: g3, branch: brMath, subjects: [subMath, subMathPure, subMathApp, subPhysics] });
studentProfile(uStudent2, { status: "approved", grade: g3, branch: brSci, subjects: [subMath, subPhysics, subChem, subBio] });
studentProfile(uStudent3, { status: "pending", grade: g3, branch: brMath, subjects: [subMath, subPhysics] });

run(`INSERT INTO parent_profiles (user_id, relation) VALUES (?,?)`, uParent, "الأب");
run(`INSERT INTO parent_student_links (id, parent_user_id, student_user_id, status, requested_by, created_at, decided_at) VALUES (?,?,?,?,?,?,?)`,
  id("pl"), uParent, uStudent, "active", "parent", at(-13), at(-13));
run(`INSERT INTO parent_student_links (id, parent_user_id, student_user_id, status, requested_by, created_at) VALUES (?,?,?,?,?,?)`,
  id("pl"), uParent, uStudent2, "pending", "student", at(-3));

/* ---------- طلبات المراجعة ---------- */
function vreq(uid: string, kind: string, status: string, payload: any, decided = false, note = "") {
  const rid = id("vrq");
  run(`INSERT INTO verification_requests (id, user_id, kind, payload_json, status, reviewer_id, decision_note, created_at, decided_at) VALUES (?,?,?,?,?,?,?,?,?)`,
    rid, uid, kind, JSON.stringify(payload), status, decided ? uAdmin : null, note || null, at(-5), decided ? at(-4) : null);
  run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
    id("ah"), rid, uid, "submit", "إرسال الطلب", at(-5));
  if (decided) run(`INSERT INTO approval_history (id, request_id, actor_id, action, note, created_at) VALUES (?,?,?,?,?,?)`,
    id("ah"), rid, uAdmin, status, note || "قرار المراجعة", at(-4));
  return rid;
}
vreq(uStudent, "student", "approved", { grade: "الثالث الثانوي", branch: "علمي رياضة" }, true, "البيانات مكتملة.");
vreq(uStudent2, "student", "approved", { grade: "الثالث الثانوي", branch: "علمي علوم" }, true, "البيانات مكتملة.");
vreq(uStudent3, "student", "pending", { grade: "الثالث الثانوي", branch: "علمي رياضة" });
vreq(uTeacher, "teacher", "approved", { specialty: "الرياضيات", years: 12 }, true, "تم التحقق من الهوية والمستندات.");
vreq(uTeacher2, "teacher", "pending", { specialty: "الفيزياء", years: 7 });

/* ---------- أصول وملفات ---------- */
const examPdf = fs.readFileSync(path.join(process.cwd(), "data/fixtures/واجب-المحاضرة-الأولى-10-صفحات.pdf"));
const notesPdf = fs.readFileSync(path.join(process.cwd(), "data/fixtures/ملزمة-المحاضرة-الأولى.pdf"));
const sampleVideo = fs.readFileSync(path.join(process.cwd(), "data/fixtures/sample-lesson.mp4"));

/* ---------- كورس المدرس ---------- */
const courseId = "crs_math3";
run(`INSERT INTO courses (id, teacher_user_id, academy_user_id, title, slug, description, education_system_id, academic_year_id, grade_level_id, branch_id, subject_id, pricing_type, price_cents, status, theme_key, created_at, published_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  courseId, uTeacher, null, "الرياضيات، التفاضل والتكامل", "math-3-calculus",
  "كورس كامل للصف الثالث الثانوي: النهايات والاتصال، قواعد الاشتقاق، وتطبيقات التفاضل.",
  sec.sid, sec.yid, g3, brMath, subMath, "one_time", 35000, "published", "clean", at(-30), at(-25));

const unit1 = id("unt"), unit2 = id("unt");
run(`INSERT INTO course_units (id, course_id, title, position) VALUES (?,?,?,1)`, unit1, courseId, "الشهر الأول، النهايات والاتصال");
run(`INSERT INTO course_units (id, course_id, title, position) VALUES (?,?,?,2)`, unit2, courseId, "الشهر الثاني، تطبيقات التفاضل");

function lecture(unitId: string, title: string, position: number, published = true, summary = "") {
  const lid = id("lec");
  run(`INSERT INTO lectures (id, unit_id, title, summary, position, is_published) VALUES (?,?,?,?,?,?)`,
    lid, unitId, title, summary, position, published ? 1 : 0);
  return lid;
}
function section(lectureId: string, title: string, position: number, ruleId?: string | null) {
  const sid = id("sec");
  run(`INSERT INTO lecture_sections (id, lecture_id, title, position, is_visible, unlock_rule_id) VALUES (?,?,?,?,1,?)`,
    sid, lectureId, title, position, ruleId ?? null);
  return sid;
}
function rule(mode: string, conditions: any[]) {
  const rid = id("rul");
  run(`INSERT INTO content_unlock_rules (id, mode, conditions_json) VALUES (?,?,?)`, rid, mode, JSON.stringify(conditions));
  return rid;
}
function item(sectionId: string, type: string, title: string, position: number, opts: { payload?: any; assetId?: string; assessmentId?: string; ruleId?: string; duration?: number } = {}) {
  const iid = id("itm");
  run(`INSERT INTO content_items (id, section_id, type, title, position, is_visible, payload_json, media_asset_id, assessment_id, unlock_rule_id, duration_sec, created_at)
       VALUES (?,?,?,?,?,1,?,?,?,?,?,?)`,
    iid, sectionId, type, title, position, JSON.stringify(opts.payload ?? {}), opts.assetId ?? null,
    opts.assessmentId ?? null, opts.ruleId ?? null, opts.duration ?? null, at(-24));
  return iid;
}

const lec1 = lecture(unit1, "المحاضرة الأولى: النهايات والاتصال", 1, true, "تعريف النهاية، قواعد حسابها، والاتصال.");
const s1 = section(lec1, "1. الشرح", 1);
const ytItem = item(s1, "video_youtube", "شرح النهايات والاتصال", 1, {
  payload: { video_id: "WUvTyaaNkzM", url: "https://www.youtube.com/watch?v=WUvTyaaNkzM" }, duration: 1260,
});
[[0, 180, "المقدمة وخطة المحاضرة"], [180, 600, "تعريف النهاية وقواعدها"], [600, 960, "أمثلة محلولة"], [960, 1260, "ملخص وأخطاء شائعة"]]
  .forEach(([st, en, t], i) => run(`INSERT INTO video_chapters (id, content_item_id, title, start_sec, end_sec, position) VALUES (?,?,?,?,?,?)`,
    id("vch"), ytItem, t as string, st as number, en as number, i));
const notesAsset = saveBuffer(notesPdf, { ownerId: uTeacher, policy: "course", courseId, originalName: "ملزمة المحاضرة الأولى.pdf" });
item(s1, "pdf", "ملزمة المحاضرة الأولى (PDF)", 2, { assetId: notesAsset.id, payload: { pages: notesAsset.page_count } });

const s2 = section(lec1, "2. التطبيق التفاعلي", 2);
const examPdfAsset = saveBuffer(examPdf, { ownerId: uTeacher, policy: "course", courseId, originalName: "واجب المحاضرة الأولى.pdf" });

const hw = createAssessment({
  courseId, teacherId: uTeacher, lectureId: lec1, title: "واجب المحاضرة الأولى، النهايات والاتصال",
  description: "١٠ أسئلة اختيار من متعدد، كل سؤال في صفحة من الملف. اختر الحرف الصحيح لكل سؤال.",
  kind: "homework", templateKey: "classic",
  settings: { attempts_allowed: 2, time_limit_min: null, pass_percent: 60, show_score: "immediate", show_answers: true },
});
const hwPages = ingestPdfAsQuestions(hw.versionId, examPdfAsset.id);
const hwQuestions = all<any>(`SELECT * FROM assessment_questions WHERE version_id = ? ORDER BY position`, hw.versionId);
const HW_KEYS = ["c", "a", "a", "a", "b", "b", "c", "b", "b", "a"];
hwQuestions.forEach((q, i) => setCorrectKey(q.id, HW_KEYS[i], uTeacher, "مفتاح الإجابة الأولي"));
publishAssessment(hw.assessmentId, uTeacher);
item(s2, "assessment", "واجب المحاضرة الأولى", 1, { assessmentId: hw.assessmentId, payload: { questions: hwPages, kind: "homework" } });

const solVideoAsset = saveBuffer(sampleVideo, { ownerId: uTeacher, policy: "course", courseId, originalName: "فيديو حل الواجب.mp4" });
const ruleAfterSubmit = rule("all", [{ type: "submission", assessment_id: hw.assessmentId, label: "سلّم واجب المحاضرة الأولى أولًا ليفتح فيديو الحل" }]);
item(s2, "video_file", "فيديو حل الواجب", 2, { assetId: solVideoAsset.id, ruleId: ruleAfterSubmit, payload: { duration: 18 } });

const s3 = section(lec1, "3. الامتحان", 3);
const exam = createAssessment({
  courseId, teacherId: uTeacher, lectureId: lec1, title: "امتحان المحاضرة الأولى",
  description: "٤ أسئلة قصيرة على النهايات والاتصال. الدرجة من ٤، والنجاح من ٦٠٪.",
  kind: "exam", templateKey: "focus",
  settings: { attempts_allowed: 1, time_limit_min: 20, pass_percent: 60, show_score: "immediate", show_answers: true },
});
const EXAM_STEMS = [
  "ما قيمة lim(x→3) (x² − 9)/(x − 3)؟",
  "الدالة f(x) = 1/x عند x = 0 تكون",
  "lim(x→∞) 1/x تساوي",
  "إذا كانت f متصلة عند a فإن",
];
const EXAM_OPTIONS = [
  ["6", "3", "0", "غير موجودة"],
  ["غير معرفة", "تساوي صفرًا", "تساوي ١", "تساوي ∞"],
  ["∞", "0", "1", "غير موجودة"],
  ["lim(x→a) f(x) = f(a)", "f(a) = 0", "f'(a) = 0", "النهاية غير موجودة"],
];
EXAM_STEMS.forEach((stem, i) => {
  const qid = addBlankQuestion(exam.versionId, { stem });
  run(`UPDATE assessment_questions SET options_json = ? WHERE id = ?`, JSON.stringify(EXAM_OPTIONS[i]), qid);
  setCorrectKey(qid, ["a", "a", "b", "a"][i], uTeacher, "مفتاح الإجابة");
});
publishAssessment(exam.assessmentId, uTeacher);
item(s3, "assessment", "امتحان المحاضرة الأولى", 1, { assessmentId: exam.assessmentId, payload: { questions: 4, kind: "exam" } });
const ruleAfterExam = rule("all", [{ type: "score", assessment_id: exam.assessmentId, min_percent: 60, label: "احصل على ٦٠٪ في امتحان المحاضرة الأولى" }]);
item(s3, "video_youtube", "فيديو حل الامتحان", 2, {
  payload: { video_id: "2ZgBJxT9pbU", url: "https://www.youtube.com/watch?v=2ZgBJxT9pbU" }, ruleId: ruleAfterExam,
});

const lec2 = lecture(unit1, "المحاضرة الثانية: قواعد الاشتقاق", 2, true, "مشتقة المجموع والضرب والقسمة، وقاعدة السلسلة.");
const l2s1 = section(lec2, "1. الشرح", 1, ruleAfterExam);
item(l2s1, "video_youtube", "قواعد الاشتقاق، الشرح الكامل", 1, {
  payload: { video_id: "WUvTyaaNkzM", url: "https://www.youtube.com/watch?v=WUvTyaaNkzM" },
});
item(l2s1, "pdf", "ملزمة قواعد الاشتقاق", 2, { assetId: notesAsset.id });
const l2s2 = section(lec2, "2. التطبيق", 2);
item(l2s2, "announcement", "تعليمات التطبيق", 1, { payload: { body: "حل الأمثلة في الملزمة قبل الحصة القادمة، وسيتم رفع واجب المحاضرة الثانية بعد الحصة." } });

const lec3 = lecture(unit2, "المحاضرة الثالثة: القيم العظمى والصغرى", 1, false, "قيد الإعداد.");
const l3s1 = section(lec3, "1. الشرح", 1);
item(l3s1, "announcement", "قريبًا", 1, { payload: { body: "المحاضرة قيد التسجيل." } });

/* كورس مجاني للمدرس (كان باسم الأكاديمية قبل إلغائها) */
const course2 = "crs_physics_free";
run(`INSERT INTO courses (id, teacher_user_id, academy_user_id, title, slug, description, education_system_id, academic_year_id, grade_level_id, branch_id, subject_id, pricing_type, price_cents, status, theme_key, created_at, published_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  course2, uTeacher, null, "الفيزياء، مراجعة ليلة الامتحان", "physics-revision",
  "مراجعة سريعة لأهم قوانين الفيزياء للثالث الثانوي، مجانية بالكامل.",
  sec.sid, sec.yid, g3, brSci, subPhysics, "free", 0, "published", "fresh", at(-20), at(-18));
/* ---------- أولوية الظهور في البحث: مشترك مفعّل + طلب مستني ---------- */
const course3 = id("crs");
run(`INSERT INTO courses (id, teacher_user_id, academy_user_id, title, slug, description, education_system_id, academic_year_id, grade_level_id, branch_id, subject_id, pricing_type, price_cents, status, theme_key, created_at, published_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  course3, uTeacher2, null, "الفيزياء، أساسيات الحركة", "physics-motion-basics",
  "كورس تمهيدي في الحركة والقوى للثالث الثانوي، شرح مبسط مع أمثلة محلولة.",
  sec.sid, sec.yid, g3, brSci, subPhysics, "one_time", 20000, "published", "clean", at(-15), at(-12));
run(`INSERT INTO teacher_search_keywords (teacher_user_id, keywords, username, status, requested_at, decided_at) VALUES (?,?,?,?,?,?)`,
  uTeacher, "محمود الشريف، تفاضل، رياضيات", "mahmoud-math", "active", at(-10), at(-9));
run(`INSERT INTO teacher_search_keywords (teacher_user_id, keywords, username, status, requested_at) VALUES (?,?,?,?,?)`,
  uTeacher2, "هدى منصور، فيزياء", "huda-physics", "pending", at(-2));

const u2 = id("unt");
run(`INSERT INTO course_units (id, course_id, title, position) VALUES (?,?,?,1)`, u2, course2, "المراجعة النهائية");
const lecF = lecture(u2, "مراجعة القوانين الأساسية", 1, true);
const sF = section(lecF, "1. الفيديو", 1);
item(sF, "video_youtube", "أهم ١٠ قوانين في الفيزياء", 1, { payload: { video_id: "2ZgBJxT9pbU", url: "https://www.youtube.com/watch?v=2ZgBJxT9pbU" } });

/* ---------- طرق الدفع والاشتراكات ---------- */
const pmInsta = id("pm");
run(`INSERT INTO teacher_payment_methods (id, teacher_user_id, kind, label, instructions, account_value, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)`,
  pmInsta, uTeacher, "instapay", "إنستاباي", "حوّل المبلغ على رقم إنستاباي ثم ارفع صورة التحويل مع رقم العملية.", "mahmoud.math@instapay", at(-24));
const pmVodafone = id("pm");
run(`INSERT INTO teacher_payment_methods (id, teacher_user_id, kind, label, instructions, account_value, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)`,
  pmVodafone, uTeacher, "vodafone_cash", "فودافون كاش", "حوّل على الرقم ثم ارفع صورة الإيصال.", "01000000010", at(-24));
run(`INSERT INTO teacher_payment_methods (id, teacher_user_id, kind, label, instructions, account_value, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)`,
  id("pm"), uTeacher, "bank", "تحويل بنكي", "بنك مصر، حساب 1234567890، محمود الشريف. ارفع صورة التحويل.", "1234567890", at(-24));
run(`INSERT INTO teacher_payment_methods (id, teacher_user_id, kind, label, instructions, account_value, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)`,
  id("pm"), uTeacher, "cash", "دفع نقدي في المركز", "الدفع في مقر المركز: ٥ شارع مصطفى النحاس، مدينة نصر.", null, at(-24));

const order1 = "ord_confirmed";
run(`INSERT INTO subscription_orders (id, course_id, student_user_id, payment_method_id, amount_cents, status, reference, reviewed_by, reviewed_at, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  order1, courseId, uStudent, pmInsta, 35000, "confirmed", "NLM-1001", uTeacher, at(-12), at(-13), at(-12));
run(`INSERT INTO subscriptions (id, order_id, course_id, student_user_id, status, starts_at, ends_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  id("sub"), order1, courseId, uStudent, "active", at(-12), at(170), at(-12));
run(`INSERT INTO enrollments (id, course_id, student_user_id, status, source, starts_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  id("enr"), courseId, uStudent, "active", "subscription", at(-12), at(170), at(-12));

const order2 = "ord_pending";
run(`INSERT INTO subscription_orders (id, course_id, student_user_id, payment_method_id, amount_cents, status, reference, student_note, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
  order2, courseId, uStudent2, pmVodafone, 35000, "proof_uploaded", "NLM-1002", "حوّلت من رقم والدي، صورة الإيصال مرفوعة.", at(-1), at(-1));
run(`INSERT INTO payment_proofs (id, order_id, asset_id, transaction_ref, note, uploaded_by, created_at) VALUES (?,?,?,?,?,?,?)`,
  id("prf"), order2, examPdfAsset.id, "VF-778812", "إيصال فودافون كاش", uStudent2, at(-1));
run(`INSERT INTO subscriptions (id, order_id, course_id, student_user_id, status, starts_at, ends_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  id("sub"), order2, courseId, uStudent2, "active", at(-9), at(170), at(-9));
run(`INSERT INTO enrollments (id, course_id, student_user_id, status, source, starts_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  id("enr"), courseId, uStudent2, "active", "manual", at(-9), at(170), at(-9));

/* ---------- حركة حديثة عشان اتجاهات آخر ٧ أيام تبان حقيقية ---------- */
const order3 = "ord_recent";
run(`INSERT INTO subscription_orders (id, course_id, student_user_id, payment_method_id, amount_cents, status, reference, reviewed_by, reviewed_at, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  order3, courseId, uStudent3, pmInsta, 35000, "confirmed", "NLM-1003", uTeacher, at(-3), at(-3), at(-3));
run(`INSERT INTO subscriptions (id, order_id, course_id, student_user_id, status, starts_at, ends_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  id("sub"), order3, courseId, uStudent3, "active", at(-3), at(170), at(-3));
run(`INSERT INTO enrollments (id, course_id, student_user_id, status, source, starts_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  id("enr"), courseId, uStudent3, "active", "subscription", at(-3), at(170), at(-3));

/* ---------- محاولة مصححة للطالب الثاني ---------- */
const attempt = startAttempt(uStudent2, hw.assessmentId);
const STUD2_ANSWERS = ["c", "a", "b", "a", "b", "c", "c", "b", "a", "a"];
hwQuestions.forEach((q, i) => saveAnswer(attempt.id, uStudent2, q.id, [STUD2_ANSWERS[i]]));
submitAttempt(attempt.id, uStudent2);

/* ---------- نقاط وترتيب ---------- */
run(`INSERT INTO leaderboard_settings (course_id, is_visible, display_mode) VALUES (?,1,'masked')`, courseId);
const BADGES: [string, string, string][] = [
  ["top_week", "متفوق الأسبوع", "أعلى نقاط في الأسبوع"],
  ["most_improved", "أفضل تحسن", "أكبر تحسن في الدرجات"],
  ["streak", "الالتزام المستمر", "تسليم في المواعيد خمس مرات متتالية"],
  ["top_score", "صاحب أعلى نتيجة", "أعلى درجة في تقييم"],
  ["course_complete", "إكمال الكورس", "إكمال كل محاضرات الكورس"],
];
for (const [k, n, d] of BADGES) run(`INSERT INTO badges (key, name_ar, description, icon) VALUES (?,?,?,?)`, k, n, d, "award");
run(`INSERT INTO achievements (id, user_id, badge_key, course_id, source_id, awarded_at) VALUES (?,?,?,?,?,?)`,
  id("ach"), uStudent2, "streak", courseId, "seed", at(-1));

/* ---------- إشعارات ---------- */
notify(uStudent, "welcome", "أهلًا بك في نِلِمّها", "تم قبول حسابك. ابدأ من «كورساتي».", "/app/student");
notify(uStudent, "order", "تم تأكيد اشتراكك", "اشتراكك في كورس الرياضيات، التفاضل والتكامل نشط الآن.", `/app/student/courses/${courseId}`);
notify(uParent, "link", "تم ربط حساب ابنك", "يمكنك الآن متابعة نتائج يوسف وتقاريره.", "/app/parent");
notify(uTeacher, "order", "طلب اشتراك جديد يحتاج مراجعة", "مريم سامي رفعت إثبات تحويل لطلب NLM-1002.", "/app/teacher/orders");

/* ---------- الدعم ---------- */
const t1 = id("tkt");
run(`INSERT INTO support_tickets (id, scope, scope_id, requester_user_id, category, subject, priority, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
  t1, "platform", null, uStudent, "الحساب وتسجيل الدخول", "لا أستطيع تغيير رقم هاتفي", "normal", "new", at(-1), at(-1));
run(`INSERT INTO ticket_messages (id, ticket_id, author_user_id, body, is_staff, created_at) VALUES (?,?,?,?,0,?)`,
  id("tmsg"), t1, uStudent, "سجلت برقم قديم وعايز أغيّره للرقم الجديد. أعمل إيه؟", at(-1));
const t2 = id("tkt");
run(`INSERT INTO support_tickets (id, scope, scope_id, requester_user_id, category, subject, priority, status, assignee_user_id, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  t2, "teacher", uTeacher, uStudent2, "استفسار تعليمي", "سؤال في واجب المحاضرة الأولى، السؤال 3", "normal", "in_review", uTeacher, at(-1), at(-1));
run(`INSERT INTO ticket_messages (id, ticket_id, author_user_id, body, is_staff, created_at) VALUES (?,?,?,?,0,?)`,
  id("tmsg"), t2, uStudent2, "مش فاهمة ليه الإجابة ب مش ج في السؤال الثالث؟", at(-1));

/* ---------- مركز المساعدة ---------- */
const HELP: [string, string, string, string, string][] = [
  ["student-start", "ابدأ من هنا: أول 10 دقائق في نِلِمّها", "student", "البداية", "سجّل بياناتك، اختار نظامك وصفك، وبعد قبول حسابك هتلاقي كورساتك في «كورساتي». لو محتاج تشترك في كورس جديد، ادخل «اكتشف» واختار المدرس."],
  ["student-subscribe", "إزاي أشترك في كورس وأدفع؟", "student", "الاشتراك", "افتح صفحة الكورس، اضغط «اشترك»، اختار طريقة الدفع اللي المدرس أتاحها، حوّل المبلغ، وارفع صورة الإثبات مع رقم العملية. الاشتراك يتفعل بعد مراجعة المدرس، مش بمجرد رفع الصورة."],
  ["student-solve", "إزاي أحل واجب مصور وأسلّم؟", "student", "الواجبات", "كل سؤال في صفحة، كبّر الصورة بإصبعين، اختار الحرف من تحت الصورة، وانتقل بأرقام الأسئلة. إجاباتك بتتحفظ تلقائيًا. في آخر سؤال اضغط «تسليم» وهتشوف عدد الأسئلة اللي لم تُجب عليها."],
  ["student-results", "النتيجة والتحليل", "student", "النتائج", "بعد التسليم بتظهر درجتك، وتقدر تراجع كل سؤال: إجابتك، الإجابة الصحيحة، وشرح المدرس لو أضافه. لو المدرس رفع ملف تحليل، هيتفتح حسب شروط الفتح."],
  ["parent-link", "إزاي أربط حساب ابني؟", "parent", "الربط", "من «الأبناء» اطلب ربط الطالب برقم هاتفه، وبعد قبول الطالب أو مراجعة المنصة يظهر لك تقدمه ونتائجه فقط، ولا تظهر لك بيانات أي طالب آخر."],
  ["parent-reports", "التقارير والإشعارات", "parent", "المتابعة", "توصلك إشعارات بالنتائج والتأخير داخل التطبيق. تقدر تتحكم في أنواع الإشعارات من الإعدادات."],
  ["teacher-course", "إنشاء كورس ومحاضرة", "teacher", "الكورسات", "من «كورساتي» أنشئ كورس وحدات ومحاضرات، ثم أضف أقسامًا حرة داخل المحاضرة (شرح، تطبيق، امتحان)، وأضف فيديو يوتيوب أو ملف PDF أو صورة."],
  ["teacher-assessment", "رفع واجب PDF وضبط مفتاح الإجابة", "teacher", "التقييمات", "ارفع ملف PDF: كل صفحة تصبح سؤالًا تلقائيًا. رتّب أو ادمج أو احذف، ثم حدد الحرف الصحيح لكل سؤال. لا يمكن النشر قبل اكتمال المفتاح."],
  ["teacher-unlock", "شروط فتح المحتوى", "teacher", "الفتح", "اضبط شرط الفتح على القسم أو العنصر: بعد التسليم، أو بدرجة معينة، أو بتاريخ، أو فتح يدوي لطالب."],
  ["team-guide", "دليل فريق المدرس", "teacher_team", "الفريق", "صلاحياتك يحددها المدرس: محتوى، امتحانات، تصحيح، طلاب، اشتراكات. لا ترى إلا الكورسات الممنوحة لك."],
  ["admin-review", "مراجعة الطلبات والاعتماد", "admin", "الإدارة", "كل طلب جديد يظهر في «قائمة الانتظار». راجع البيانات والمستندات ثم اقبل أو ارفض بسبب واضح. لا يُقبل أي طلب تلقائيًا."],
];
for (const [slug, title, audience, category, body] of HELP) {
  run(`INSERT INTO help_articles (id, slug, title, audience, category, body_md, position, is_published) VALUES (?,?,?,?,?,?,?,1)`,
    id("hlp"), slug, title, audience, category, body, 0);
}

/* ---------- إعدادات وسجل ---------- */
run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, "platform.name", "نِلِمّها");
run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, "otp.mode", "sandbox");
run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, "review.sla_hours", "48");
audit(uAdmin, "seed.run", "system", "seed", { users: 10, courses: 2 });
audit(uTeacher, "course.publish", "course", courseId, { title: "الرياضيات، التفاضل والتكامل" });
audit(uTeacher, "assessment.publish", "assessment", hw.assessmentId, { questions: hwPages });
audit(uAdmin, "verification.approve", "user", uStudent, { kind: "student" });

console.log(JSON.stringify({
  users: get<any>(`SELECT COUNT(*) c FROM users`)?.c,
  courses: get<any>(`SELECT COUNT(*) c FROM courses`)?.c,
  questions: get<any>(`SELECT COUNT(*) c FROM assessment_questions`)?.c,
  attempts: get<any>(`SELECT COUNT(*) c FROM assessment_attempts`)?.c,
  assets: get<any>(`SELECT COUNT(*) c FROM media_assets`)?.c,
  help: get<any>(`SELECT COUNT(*) c FROM help_articles`)?.c,
}, null, 2));
