/**
 * بيانات الديمو وحساباته، إعداد، مش سكيما. بيتشغّل **بأمر المالك**، مش من التطبيق.
 */
import { get, pipeline, run, toObjects, nowIso } from "./db";


/* ===== عزل النسخة التجريبية ===== */
// الحسابات المزروعة بتتعلّم كـ demo على مستوى البيانات (مش بالاسم)،
// وجلسة demo بتشوف بيانات demo بس. ومستند الهوية التجريبي بيتزرع مرة واحدة.
const DEMO_USER_IDS = ["usr_student", "usr_student2", "usr_student3", "usr_teacher", "usr_teacher2", "usr_parent", "usr_admin", "usr_support", "usr_team", "usr_academy"];

const DEMO_PDF = [
  "%PDF-1.4",
  "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
  "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
  "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 260]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj",
  "4 0 obj<</Length 120>>stream",
  "BT /F1 18 Tf 40 170 Td (SAMPLE DOCUMENT) Tj ET",
  "BT /F1 11 Tf 40 140 Td (Demo only - not a real ID.) Tj ET",
  "BT /F1 11 Tf 40 120 Td (Generated placeholder for testing.) Tj ET",
  "endstream endobj",
  "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj",
  "trailer<</Root 1 0 R>>",
  "%%EOF",
].join("\n");


function ensureDemoIsolation() {
  const now = new Date().toISOString();
  const pdf = Buffer.from(DEMO_PDF, "latin1");
  try {
    pipeline([
      { sql: "ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0", params: [] },
    ]);
  } catch {}
  try {
    pipeline([
      { sql: `UPDATE users SET is_demo = 1 WHERE id IN (${DEMO_USER_IDS.map(() => "?").join(",")})`, params: DEMO_USER_IDS },
      {
        sql: `INSERT OR IGNORE INTO media_assets (id, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, original_name, created_at)
              VALUES ('ast_demo_sample', 'usr_admin', 'pdf', 'private', NULL, '/demo/sample.pdf', 'application/pdf', ?, 'نموذج مستند تجريبي.pdf', ?)`,
        params: [pdf.length, now],
      },
      { sql: `INSERT OR REPLACE INTO media_blobs (asset_id, data) VALUES ('ast_demo_sample', ?)`, params: [pdf] },
      {
        sql: `UPDATE verification_requests SET document_asset_id = 'ast_demo_sample'
              WHERE status = 'pending' AND (document_asset_id IS NULL OR document_asset_id = '')
              AND user_id IN (SELECT id FROM users WHERE is_demo = 1)`,
        params: [],
      },
    ]);
  } catch {}
}

/** حذف دور الأكاديمية وحسابها، بنسخة احتياطية في الملف قبل أي حذف. */
export function removeAcademyRole(backup: Record<string, any>) {
  const report: string[] = [];
  const now = new Date().toISOString();
  let refs: { t: string; c: string }[] = [];
  try {
    refs = toObjects(
      pipeline([
        {
          sql: `SELECT m.name AS t, p.name AS c FROM sqlite_master m JOIN pragma_table_info(m.name) p
                WHERE m.type = 'table' AND p.name IN ('user_id','owner_user_id','actor_id','student_user_id',
                'teacher_user_id','academy_user_id','reviewer_id','reviewed_by','handled_by','sender_id','uploaded_by')`,
          params: [],
        },
      ])[0]
    ) as { t: string; c: string }[];
  } catch { refs = []; }
  const fallback: [string, string][] = [
    ["user_roles", "user_id"], ["academy_members", "academy_user_id"], ["academy_branches", "academy_user_id"],
    ["academy_profiles", "user_id"], ["verification_requests", "user_id"], ["sessions", "user_id"],
    ["courses", "academy_user_id"], ["enrollments", "student_user_id"], ["media_assets", "owner_user_id"],
  ];
  const pairs: [string, string][] = [...refs.map((r) => [r.t, r.c] as [string, string]), ...fallback];
  const seen = new Set<string>();
  let removed = 0;
  backup.rows = backup.rows ?? {};
  for (const [t, c] of pairs) {
    const key = `${t}.${c}`;
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      const rows = toObjects(pipeline([{ sql: `SELECT * FROM "${t}" WHERE "${c}" = 'usr_academy'`, params: [] }])[0]);
      if (!rows.length) continue;
      backup.rows[key] = rows;
      pipeline([{ sql: `DELETE FROM "${t}" WHERE "${c}" = 'usr_academy'`, params: [] }]);
      removed += rows.length;
      report.push(`${key}: ${rows.length} صف`);
    } catch {}
  }
  for (const [sql, label] of [
    ["DELETE FROM users WHERE id = 'usr_academy'", "users"],
    ["DELETE FROM roles WHERE key = 'academy'", "roles"],
  ] as [string, string][]) {
    try {
      const rows = toObjects(pipeline([{ sql: sql.replace("DELETE FROM", "SELECT * FROM").replace(/ WHERE .*/, " WHERE " + (label === "users" ? "id = 'usr_academy'" : "key = 'academy'")), params: [] }])[0]);
      if (rows.length) { backup.rows[label] = rows; pipeline([{ sql, params: [] }]); removed += rows.length; report.push(`${label}: ${rows.length} صف`); }
    } catch {}
  }
  backup.removedAt = now;
  backup.total = removed;
  return report;
}


/** شجرة الدرس التجريبية بالشكل اللي صاحبه طلبه: مجلدات جوه مجلدات، وقفل على حل الواجب والامتحان. */
function ensureDemoTree() {
  try {
    const COURSE = "crs_ae6898d60c1e46a98f5465";
    const course = toObjects(pipeline([{ sql: "SELECT * FROM courses WHERE id = ?", params: [COURSE] }])[0])[0] as any;
    if (!course) return;
    // المجلدات الفاضية اللي فضلت من الشكل القديم بتتشال دايمًا
    try { pipeline([{ sql: "DELETE FROM content_nodes WHERE id IN ('nod_demo_l2','nod_demo_u2')", params: [] }]); } catch {}
    const have = toObjects(pipeline([{ sql: "SELECT COUNT(*) AS c FROM content_nodes WHERE id LIKE 'nod_demo%'", params: [] }])[0])[0] as any;
    if ((have?.c ?? 0) >= 17) return;
    const vid = toObjects(pipeline([{ sql: "SELECT payload_json FROM content_nodes WHERE course_id = ? AND kind = 'video' ORDER BY created_at LIMIT 1", params: [COURSE] }])[0])[0] as any;
    const pdf = toObjects(pipeline([{ sql: "SELECT * FROM media_assets WHERE course_id = ? AND original_name = 'demo-lecture.pdf' LIMIT 1", params: [COURSE] }])[0])[0] as any;
    let videoPayload = "{}";
    try { const u = JSON.parse(vid?.payload_json ?? "{}"); if (u?.url) videoPayload = JSON.stringify({ url: u.url }); } catch {}
    const now = new Date().toISOString();
    const teacherId = course.teacher_user_id;
    const stmts: { sql: string; params: any[] }[] = [];

    const solPdfId = "med_demohlsol";
    if (pdf) {
      stmts.push({ sql: `INSERT OR IGNORE INTO media_assets (id, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, original_name, page_count, parent_asset_id, created_at)
        SELECT ?, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, ?, page_count, id, ? FROM media_assets WHERE id = ?`,
        params: [solPdfId, "حل التمارين.pdf", now, pdf.id] });
    }

    const mkAssessment = (asmId: string, verId: string, title: string, kind: string, stems: string[]) => {
      stmts.push({ sql: `INSERT OR IGNORE INTO assessments (id, course_id, teacher_user_id, lecture_id, title, description, kind, template_key, status, created_at, published_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`, params: [asmId, COURSE, teacherId, null, title, "", kind, "classic", "published", now, now] });
      stmts.push({ sql: `INSERT OR IGNORE INTO assessment_versions (id, assessment_id, version_no, settings_json, note, created_by, created_at)
        VALUES (?,?,?,?,?,?,?)`, params: [verId, asmId, 1, JSON.stringify({ attempts_allowed: 2, pass_percent: 60 }), "النسخة الأولى", teacherId, now] });
      stmts.push({ sql: `UPDATE assessments SET current_version_id = ? WHERE id = ?`, params: [verId, asmId] });
      stems.forEach((stem, i) => {
        stmts.push({ sql: `INSERT OR IGNORE INTO assessment_questions (id, version_id, position, type, source_kind, options_json, points, stem_text, correct_key)
          VALUES (?,?,?,?,?,?,?,?,?)`, params: [`qst_${asmId.slice(4)}_${i + 1}`, verId, i + 1, "single", "text", JSON.stringify(["أ", "ب", "ج", "د"]), 1, stem, "a"] });
      });
    };
    mkAssessment("asm_demowajib", "asv_demowajib", "واجب المحاضرة الأولى", "homework", [
      "القانون التاني لنيوتن بيربط القوة بالتسارع إزاي؟",
      "لو الكتلة اتضاعفت والقوة ثابتة، التسارع بيحصل له إيه؟",
    ]);
    mkAssessment("asm_demoexam", "asv_demoexam", "امتحان الشهر", "exam", [
      "وحدة قياس القوة في النظام الدولي هي؟",
      "الجسم الساكن يفضل ساكن لحد ما تأثر عليه قوة محصلة، ده قانون؟",
    ]);

    const node = (nid: string, parent: string | null, kind: string, title: string, pos: number,
      extra: { payload?: string; asset?: string | null; asm?: string | null; lockOn?: string | null; lockRef?: string | null } = {}) => {
      stmts.push({ sql: `INSERT OR IGNORE INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, media_asset_id, assessment_id, lock_on, lock_ref, is_published, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        params: [nid, COURSE, parent, kind, title, pos, extra.payload ?? "{}", extra.asset ?? null, extra.asm ?? null, extra.lockOn ?? null, extra.lockRef ?? null, 1, now] });
    };

    node("nod_demo_u1", null, "folder", "الوحدة الأولى", 1);
    node("nod_demo_l1", "nod_demo_u1", "folder", "المحاضرة الأولى", 1);
    node("nod_demo_sharh", "nod_demo_l1", "folder", "الشرح", 1);
    node("nod_demo_sharh_v1", "nod_demo_sharh", "video", "فيديو الشرح", 1, { payload: videoPayload });
    node("nod_demo_sharh_f1", "nod_demo_sharh", "file", "ملخص المحاضرة", 2, { asset: pdf?.id ?? null });
    node("nod_demo_sharh_v2", "nod_demo_sharh", "video", "فيديو مثال محلول", 3, { payload: videoPayload });
    node("nod_demo_tatbiq", "nod_demo_l1", "folder", "التطبيق التفاعلي", 2);
    node("nod_demo_tatbiq_v1", "nod_demo_tatbiq", "video", "فيديو التطبيق", 1, { payload: videoPayload });
    node("nod_demo_tatbiq_f1", "nod_demo_tatbiq", "file", "ورقة التطبيق", 2, { asset: pdf?.id ?? null });
    node("nod_demo_wagib", "nod_demo_l1", "folder", "الواجب", 3);
    node("nod_demo_hw", "nod_demo_wagib", "assignment", "واجب المحاضرة الأولى", 1, { asm: "asm_demowajib" });
    node("nod_demo_hw_v", "nod_demo_wagib", "video", "فيديو حل الواجب", 2, { payload: videoPayload, lockOn: "submitted", lockRef: "nod_demo_hw" });
    node("nod_demo_hw_f", "nod_demo_wagib", "file", "ملف حل الواجب", 3, { asset: pdf ? solPdfId : null, lockOn: "submitted", lockRef: "nod_demo_hw" });
    node("nod_demo_emtehan", "nod_demo_l1", "folder", "الامتحان", 4);
    node("nod_demo_exam", "nod_demo_emtehan", "exam", "امتحان الشهر", 1, { asm: "asm_demoexam" });
    node("nod_demo_exam_v", "nod_demo_emtehan", "video", "فيديو حل الامتحان", 2, { payload: videoPayload, lockOn: "submitted", lockRef: "nod_demo_exam" });
    node("nod_demo_exam_f", "nod_demo_emtehan", "file", "ملف حل الامتحان", 3, { asset: pdf ? solPdfId : null, lockOn: "submitted", lockRef: "nod_demo_exam" });

    // الطالب التجريبي مسجّل في الكورس عشان المعاينة تبقى من جلسة طالب حقيقية
    stmts.push({ sql: `INSERT OR IGNORE INTO enrollments (id, course_id, student_user_id, status, source, starts_at, created_at)
      SELECT 'enr_demophys', ?, id, 'active', 'demo', ?, ? FROM users WHERE phone = '01000000001'`,
      params: [COURSE, now, now] });

    // كل جملة لوحدها: لو واحدة فشلت الباقي بيكمّل
    for (const st of stmts) { try { pipeline([st]); } catch {} }
  } catch {}
}


/**
 * طالب ديمو فاضي (مش مشترك في أي كورس) عشان حالة «حد الطلاب» تبقى قابلة للاختبار:
 * المدرس على حد طلاب معيّن، والطالب ده مش من طلابه، فتأكيد اشتراكه لازم يتقفل.
 * بيانات ديمو صريحة (is_demo = 1) وبتتشال مع باقي الديمو قبل الإطلاق.
 */
function ensureDemoLimitStudent() {
  try {
    const have = toObjects(pipeline([{ sql: "SELECT 1 AS ok FROM users WHERE id = 'usr_demo_limit'", params: [] }])[0])[0] as any;
    if (!have?.ok) {
      const now = new Date().toISOString();
      pipeline([
        {
          sql: `INSERT OR IGNORE INTO users (id, phone, email, password_hash, full_name, status, created_at, is_demo)
                SELECT 'usr_demo_limit', '01000000077', 'limit.demo@demo.nelimha.app', password_hash, 'طالب ديمو، حد الخطة', 'active', ?, 1
                FROM users WHERE id = 'usr_student'`,
          params: [now],
        },
      ]);
    }
    // صف الدور بيتكتب بشكل مستقل ومتكرر الآمان: الحساب اللي اتزرع قبل كده
    // مايفضلش من غير دور، والنداء التاني مبيضيفش صف تاني.
    pipeline([
      { sql: `INSERT INTO user_roles (user_id, role, scope_type, scope_id, granted_at)
              SELECT 'usr_demo_limit', 'student', 'global', NULL, ?
              WHERE EXISTS (SELECT 1 FROM users WHERE id = 'usr_demo_limit')
                AND NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = 'usr_demo_limit' AND role = 'student')`,
        params: [new Date().toISOString()] },
    ]);
  } catch {}
}

/** كل بيانات الديمو، بالترتيب، مرة واحدة بأمر المالك. */

/** تقرير متابعة تجريبي: عشان صفحة /r/[token] تبقى قابلة للتجربة من غير توكن يدوي. */
function ensureDemoReportToken() {
  try {
    run(`INSERT INTO wa_report_tokens (token, student_user_id, course_id, note, created_at, period_days)
         VALUES ('rpt_demo_math3', 'usr_student', 'crs_math3', 'تقرير متابعة أسبوعي', ?, 7)
         ON CONFLICT(token) DO NOTHING`, nowIso());
  } catch { /* التوكن مش حرج */ }
}


/**
 * 5 مدرسين ديمو معتمدين بكورسات منشورة، عشان دليل المدرسين يبان حقيقي
 * (كلهم is_demo = 1، وبيتشالوا مع تنضيف الديمو).
 */

/** حسابين فريلانسر ديمو بتخصصين مختلفين، عشان مساحة الفريلانسر تتجرب من الطرفين. */
function ensureDemoFreelancers() {
  const people = [
    ["usr_fl1", "01000000030", "نور الشريف", ["fs_graphic", "fs_video"], 4,
      "مصمم جرافيك ومنتج فيديو للمدرسين.", "https://example.com/portfolio"],
    ["usr_fl2", "01000000031", "منى عبد الرحمن", ["fs_books", "fs_print"], 6,
      "تصميم وتجهيز الملازم والامتحانات للطباعة، وتسليم في المواعيد.", "https://example.com/mona-portfolio"],
  ] as const;
  let passwordHash = "$demo$";
  try { passwordHash = String(get<any>(`SELECT password_hash FROM users WHERE id = 'usr_student'`)?.password_hash ?? "$demo$"); } catch { /* */ }
  const now = nowIso();
  for (const [userId, phone, name, specialties, years, bio, portfolio] of people) {
    try {
      run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, phone_verified_at, created_at, is_demo)
           VALUES (?,?,NULL,?,?,'active',?,?,1)
           ON CONFLICT(id) DO UPDATE SET full_name = excluded.full_name`,
        userId, phone, passwordHash, name, now, now);
      run(`INSERT OR IGNORE INTO user_roles (user_id, role, scope_type, scope_id, granted_at) VALUES (?, 'freelancer', 'global', '', ?)`, userId, now);
      run(`INSERT OR REPLACE INTO freelancer_profiles (user_id, country, specialties_json, years_experience, bio, portfolio_url, status, submitted_at, reviewed_at, is_verified)
           VALUES (?, 'EG', ?, ?, ?, ?, 'approved', ?, ?, 1)`,
        userId, JSON.stringify(specialties), years, bio, portfolio, now, now);
    } catch { /* الفريلانسر مش حرج */ }
  }
}

function ensureDemoTeachers() {
  const teachers = [
    ["usr_teacher3", "01000000021", "أ. سارة عبد الرحمن", "مدرسة الكيمياء للثانوية العامة", "الكيمياء العضوية والتحليلية بأسلوب مبني على التجربة، ومراجعات قصيرة كل أسبوع.", "الجيزة", "الكيمياء", 8, "sub_chemistry", "chemistry", "كيمياء الثانوية العامة، من الصفر للامتحان", 30000],
    ["usr_teacher4", "01000000022", "أ. كريم مصطفى", "مدرس الأحياء والعلوم الحيوية", "شرح الأحياء بالرسومات والتفاعل، وتدريب على أسئلة النظام الجديد وامتحانات الأعوام السابقة.", "الإسكندرية", "الأحياء", 6, "sub_biology", "biology", "الأحياء، الفصل الأول كامل", 25000],
    ["usr_teacher5", "01000000023", "أ. هدى سالم", "مدرسة اللغة الإنجليزية", "قواعد وقطع وكلمات في مسار واحد، مع تدريب مستمر على أسئلة الامتحان.", "القاهرة", "اللغة الإنجليزية", 9, "sub_english", "english", "اللغة الإنجليزية، تأسيس وامتحانات", 28000],
    ["usr_teacher6", "01000000024", "أ. عمر فتحي", "مدرس الفيزياء", "فيزياء بالفهم والتجربة، ومسائل مرتبة من الأسهل للأصعب، مع متابعة أسبوعية.", "المنصورة", "الفيزياء", 5, "sub_physics", "physics", "الفيزياء، الكهربية والمغناطيسية", 32000],
    ["usr_teacher7", "01000000025", "أ. نهى إبراهيم", "مدرسة الرياضيات", "رياضيات بخطوات واضحة وواجبات قصيرة، وتقارير متابعة لولي الأمر.", "أسيوط", "الرياضيات", 7, "sub_math", "math", "الرياضيات، الجبر والهندسة", 26000],
  ] as const;
  // نفس هاش حساب المدرس التجريبي، عشان المدرسين دول يقدروا يدخلوا بنفس كلمة الديمو
  let passwordHash = "$demo$";
  try { passwordHash = String(get<any>(`SELECT password_hash FROM users WHERE id = 'usr_teacher'`)?.password_hash ?? "$demo$"); } catch { /* */ }
  for (const [userId, phone, name, headline, bio, gov, specialty, years, subjectId, theme, courseTitle, price] of teachers) {
    try {
      run(`INSERT INTO users (id, phone, email, password_hash, full_name, status, phone_verified_at, created_at, is_demo)
           VALUES (?,?,?,?,?,'active',?,?,1) ON CONFLICT(id) DO NOTHING`,
        userId, phone, `${userId}@demo.nelimha.app`, passwordHash, name, nowIso(), nowIso());
      run(`INSERT INTO user_roles (user_id, role, granted_at) VALUES (?, 'teacher', ?) ON CONFLICT DO NOTHING`, userId, nowIso());
      run(`INSERT INTO teacher_profiles (user_id, display_name, headline, bio, governorate, specialty, years_experience, status, is_verified, theme_key, submitted_at, reviewed_at, reviewed_by)
           VALUES (?,?,?,?,?,?,?,'approved',1,?,?,?,'usr_admin') ON CONFLICT(user_id) DO NOTHING`,
        userId, name, headline, bio, gov, specialty, years, theme, nowIso(), nowIso());
      run(`INSERT INTO courses (id, teacher_user_id, title, slug, description, education_system_id, grade_level_id, subject_id, pricing_type, price_cents, status, theme_key, created_at, published_at)
           VALUES (?,?,?,?,?, 'sys_general_secondary', 'grd_sys_general_secondary_3', ?, 'paid', ?, 'published', ?, ?, ?) ON CONFLICT(id) DO NOTHING`,
        `crs_${theme}_demo`, userId, courseTitle, `crs-${theme}-demo`, `${courseTitle} مع ${name}.`, subjectId, price, theme, nowIso(), nowIso());
      // الكورس المنشور لازم يكون فيه محاضرة منشورة، وإلا بيبقى معروض للبيع وفاضي،
      // وده نفس الشرط اللي بيوقف المدرس الحقيقي عند النشر.
      run(`INSERT INTO course_units (id, course_id, title, position) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING`,
        `unit_${theme}_demo`, `crs_${theme}_demo`, "الوحدة الأولى", 1);
      run(`INSERT INTO lectures (id, unit_id, title, summary, position, is_published, open_all, updated_at)
           VALUES (?,?,?,?,?,1,0,?) ON CONFLICT(id) DO NOTHING`,
        `lec_${theme}_demo`, `unit_${theme}_demo`, `${courseTitle}، المحاضرة الأولى`, "مقدمة الكورس وخطة المذاكرة.", 1, nowIso());
      run(`INSERT INTO lecture_sections (id, lecture_id, title, position, is_visible) VALUES (?,?,?,?,1) ON CONFLICT(id) DO NOTHING`,
        `sec_${theme}_demo`, `lec_${theme}_demo`, "المقدمة", 1);
    } catch { /* المدرس مش حرج */ }
  }
}

export function runSeedDemo(backup: Record<string, any> = {}) {
  const report: string[] = [];
  ensureDemoIsolation();
  report.push("عزل الديمو: تم (is_demo + المستند التجريبي)");
  report.push(...removeAcademyRole(backup));
  ensureDemoTree();
  report.push("شجرة الدرس التجريبية: تمت");
  ensureDemoLimitStudent();
  report.push("طالب حد الخطة التجريبي: تم");
  ensureDemoReportToken();
  report.push("تقرير المتابعة التجريبي: تم (/r/rpt_demo_math3)");
  ensureDemoTeachers();
  ensureDemoFreelancers();
  report.push("مدرسين الديمو: تم (5 مدرسين + كورس لكل واحد)");
  for (const line of report) console.log("  " + line);
  return report;
}
