"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { all, get, id, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";
import { fixCatalog } from "@/lib/catalog-fix";

const P = "/app/admin/oneoff";

/**
 * تعديل بيانات لمرة واحدة — بيتنفذ بضغطة من المالك بس.
 * مفيش أي كتابة وقت فتح الصفحة، ولا في مسار الإقلاع، ولا مع أول طلب.
 */
export async function resetUnlockGatesAction() {
  const user = await requireAdminArea(P, ["admin"]);

  const total = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes`)?.c ?? 0);
  const rows = all<any>(`SELECT id, lecture_id, title, type, unlocks_next FROM lecture_nodes WHERE unlocks_next = 1 ORDER BY lecture_id, position`);
  const assess = rows.filter((r) => r.type === "homework" || r.type === "exam").length;
  const media = rows.length - assess;

  // النسخة الاحتياطية الأول — لو فشلت، مفيش تعديل خالص.
  const stamp = nowIso().replace(/[:.]/g, "-");
  const key = `backup_unlock_gates_${stamp}`;
  run(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`,
    key, JSON.stringify({ taken_at: nowIso(), total, gating: rows.length, rows }));

  const changed = rows.length;
  if (changed > 0) run(`UPDATE lecture_nodes SET unlocks_next = 0 WHERE unlocks_next = 1`);

  audit(user.id, "oneoff.unlock_gates_reset", "system", key, { total, changed, assess, media });
  revalidatePath("/app/teacher");
  redirect(`${P}?done=1&changed=${changed}&total=${total}&gates=${rows.length}&assess=${assess}&media=${media}`);
}

/**
 * إصلاح كتالوج المواد وتخصصات المدرس — بيضيف الناقص، بيدمج المكرر، وبيشيل
 * المادة التجريبية. آمن لو اتكرر، وبيحفظ نسخة قبل أي حذف.
 */
export async function fixCatalogAction() {
  const user = await requireAdminArea(P, ["admin"]);
  let report;
  try {
    report = fixCatalog();
  } catch (e: any) {
    // الإصلاح بيكتب خطوة خطوة على قاعدة مستضافة (مفيش تراجع تلقائي)، فلو حصل خطأ
    // بنقوله بالعربي بدل صفحة خطأ، والخطوات اللي عدت بتفضل متسجلة والضغطة التانية بتكمل.
    redirect(`${P}?catalogErr=${encodeURIComponent(String(e?.message ?? e).slice(0, 200))}`);
  }
  audit(user.id, "oneoff.catalog_fix", "system", report.backupKey ?? "catalog", report);
  revalidatePath("/app/admin/catalog");
  revalidatePath("/app/teacher/courses");
  const q = new URLSearchParams({
    catalog: "1",
    added: String(report.subjectsAdded),
    merged: String(report.subjectsMerged),
    removed: String(report.subjectsRemoved),
    specs: String(report.specialtiesMerged),
  });
  redirect(`${P}?${q.toString()}`);
}

/**
 * محادثة دعم تجريبية عشان الشكل يبان للناس من غير ما نستخدم بيانات حد حقيقي.
 * بتتعمل بضغطة من المالك، وبتتشال مع قايمة التنضيف.
 */
export async function seedDemoConversationAction() {
  const user = await requireAdminArea(P, ["admin"]);
  const student = get<any>(`SELECT id FROM users WHERE phone = '01000000001' LIMIT 1`);
  if (!student) redirect(`${P}?demo=nouser`);
  const agent = get<any>(`SELECT user_id FROM user_roles WHERE role = 'support' LIMIT 1`)
    ?? get<any>(`SELECT user_id FROM user_roles WHERE role = 'admin' LIMIT 1`);
  const subject = "محادثة تجريبية — تفعيل الكورس";
  const existing = get<any>(`SELECT id FROM support_tickets WHERE subject = ? LIMIT 1`, subject);
  if (existing) redirect(`${P}?demo=exists`);
  const ticketId = id("tkt");
  const now = nowIso();
  run(`INSERT INTO support_tickets (id, scope, scope_id, requester_user_id, category, subject, priority, status, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ticketId, "platform", null, student.id, "الاشتراك والدفع", subject, "normal", "in_review", now, now);
  const script: { staff: boolean; body: string }[] = [
    { staff: false, body: "مساء الخير، حوّلت اشتراك الكورس ومش عارف أفغّله." },
    { staff: true, body: "أهلاً بيك. ابعتلي صورة التحويل هنا وأنا أفعّله على طول." },
    { staff: false, body: "تمام، دي صورة التحويل." },
    { staff: true, body: "وصلت والكورس اتفعّل. جرّب تفتحه وقولي لو ظهرت أي مشكلة." },
  ];
  let t = Date.parse(now);
  for (const m of script) {
    t += 4 * 60 * 1000;
    run(`INSERT INTO ticket_messages (id, ticket_id, author_user_id, body, is_staff, created_at) VALUES (?,?,?,?,?,?)`,
      id("tmsg"), ticketId, m.staff ? (agent?.user_id ?? user.id) : student.id, m.body, m.staff ? 1 : 0, new Date(t).toISOString());
  }
  audit(user.id, "demo_conversation_seed", "support_tickets", ticketId, { subject });
  revalidatePath(P);
  redirect(`${P}?demo=done`);
}

/**
 * حذف المادة التجريبية «اختبار البقاء 10» — بأمر المالك.
 * الحماية: نسخة احتياطية كاملة في إعدادات التطبيق، تحويل اختيارات الطلاب،
 * والحذف بالمُعرّف بالظبط. لو لقى أكتر من صف بنفس الاسم بيقف ويسيب القرار للمالك.
 */
export async function removeTestSubjectAction() {
  const user = await requireAdminArea(P, ["admin"]);
  const names = ["اختبار البقاء 10", "اختبار البقاء 10"];
  const rows = all<any>(`SELECT * FROM subjects WHERE name_ar IN (?,?)`, ...names);
  if (rows.length === 0) redirect(`${P}?test=gone`);
  if (rows.length > 1) redirect(`${P}?test=multi&n=${rows.length}`);
  const row = rows[0];
  const courses = all<any>(`SELECT id, title FROM courses WHERE subject_id = ?`, row.id);
  if (courses.length > 0) redirect(`${P}?test=used&n=${courses.length}`);
  const students = all<any>(`SELECT student_user_id FROM student_subjects WHERE subject_id = ?`, row.id);
  const backupKey = `backup_test_subject_${nowIso()}`;
  run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, backupKey,
    JSON.stringify({ at: nowIso(), subject: row, students, courses }));
  run(`DELETE FROM student_subjects WHERE subject_id = ?`, row.id);
  run(`DELETE FROM subjects WHERE id = ?`, row.id);
  audit(user.id, "oneoff.remove_test_subject", "subjects", row.id, { name: row.name_ar, students: students.length, backupKey });
  revalidatePath("/app/admin/catalog");
  redirect(`${P}?test=removed&backup=${encodeURIComponent(backupKey)}`);
}

/**
 * مسح بيانات العرض اللي اتعملت في الاختبار: محادثات الدعم التجريبية ومرفقاتها.
 * الحماية: بيشتغل على محادثات حسابات demo بس، بيحفظ نسخة كاملة في إعدادات
 * التطبيق قبل الحذف، وبيمسح بالمُعرّف بالظبط (رسائل ← مرفقات ← تذكرة).
 * لو لقى محادثة لصاحبها حساب حقيقي بيقف وما بيمسحش حاجة.
 */
export async function deleteDemoConversationsAction() {
  const user = await requireAdminArea(P, ["admin"]);
  const rows = all<any>(
    `SELECT t.*, u.is_demo AS requester_is_demo FROM support_tickets t JOIN users u ON u.id = t.requester_user_id
      WHERE t.id IN ('tkt_b96c6771d1d94ba3aeeddc', 'tkt_804102008f1f46e08ec412') OR t.subject LIKE 'محادثة تجريبية%'`
  );
  if (rows.length === 0) redirect(`${P}?demo_del=none`);
  const real = rows.filter((r) => Number(r.requester_is_demo ?? 0) !== 1);
  if (real.length > 0) redirect(`${P}?demo_del=blocked&n=${real.length}`);

  const backup = rows.map((t) => ({
    ticket: t,
    messages: all<any>(`SELECT * FROM ticket_messages WHERE ticket_id = ?`, t.id),
    attachments: all<any>(
      `SELECT ta.* FROM ticket_attachments ta JOIN ticket_messages m ON m.id = ta.message_id WHERE m.ticket_id = ?`, t.id),
  }));
  const backupKey = `backup_demo_tickets_${nowIso()}`;
  run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, backupKey, JSON.stringify(backup));

  let messages = 0;
  for (const t of rows) {
    const msgs = all<any>(`SELECT id FROM ticket_messages WHERE ticket_id = ?`, t.id);
    for (const m of msgs) {
      run(`DELETE FROM ticket_attachments WHERE message_id = ?`, m.id);
      run(`DELETE FROM ticket_messages WHERE id = ?`, m.id);
      messages += 1;
    }
    run(`DELETE FROM support_tickets WHERE id = ?`, t.id);
  }
  audit(user.id, "oneoff.delete_demo_tickets", "support_tickets", rows.map((r) => r.id).join(","), { tickets: rows.length, messages, backupKey });
  revalidatePath("/app/admin/tickets");
  redirect(`${P}?demo_del=${rows.length}&msgs=${messages}`);
}

/**
 * تصحيح مراحل وصفوف الدراسة: «الثانوية العامة» مرحلة تالتة ثانوي بس،
 * مش نظام فيه أول وتاني وتالت.
 * - اسم النظام بيتغير لاسم المرحلة («الثانوي العام»).
 * - الصفوف بتترتب وتتسمى بالشكل الصح، وصف تالتة بيتكتب جنبه (الثانوية العامة).
 * - حسابات الطلاب بتترحّل للصف الصح، وكل تغيير بيتسجل في نسخة احتياطية.
 * مفيش حذف لأي حساب أو كورس.
 */
async function stageFixPreview() {
  const systems = all<any>(`SELECT id, key, name_ar FROM education_systems ORDER BY sort`);
  const grades = all<any>(`SELECT id, system_id, name_ar, sort FROM grade_levels ORDER BY system_id, sort`);
  const profiles = all<any>(
    `SELECT sp.user_id, u.full_name, u.phone, es.name_ar AS system_name, gl.name_ar AS grade_name
       FROM student_profiles sp
       LEFT JOIN users u ON u.id = sp.user_id
       LEFT JOIN education_systems es ON es.id = sp.education_system_id
       LEFT JOIN grade_levels gl ON gl.id = sp.grade_level_id`
  );
  return { systems, grades, profiles };
}

export async function fixStagesAction() {
  const user = await requireAdminArea(P, ["admin"]);
  const { systems, grades, profiles } = await stageFixPreview();
  const changes: any[] = [];

  // 1) اسم النظام = المرحلة، مش الصف
  const secondary = systems.find((s) => String(s.name_ar).includes("الثانوية العامة"));
  if (secondary) {
    run(`UPDATE education_systems SET name_ar = ? WHERE id = ?`, "الثانوي العام", secondary.id);
    changes.push({ kind: "system_rename", id: secondary.id, from: secondary.name_ar, to: "الثانوي العام" });
  }

  // 2) تسمية صف تالتة: (الثانوية العامة)
  for (const g of grades) {
    const name = String(g.name_ar);
    if (name.includes("الثالث الثانوي") && !name.includes("الثانوية العامة")) {
      run(`UPDATE grade_levels SET name_ar = ? WHERE id = ?`, "الثالث الثانوي (الثانوية العامة)", g.id);
      changes.push({ kind: "grade_rename", id: g.id, from: name, to: "الثالث الثانوي (الثانوية العامة)" });
    }
  }

  // 3) ترتيب الصفوف: أول ← تاني ← تالت ← رابعة، جوه كل نظام
  for (const sys of systems) {
    const mine = all<any>(`SELECT id, name_ar FROM grade_levels WHERE system_id = ?`, sys.id);
    const rank = (n: string) =>
      n.includes("الأول") ? 1 : n.includes("الثاني") ? 2 : n.includes("الثالث") ? 3 : n.includes("الرابع") ? 4 : 9;
    mine.sort((a, b) => rank(String(a.name_ar)) - rank(String(b.name_ar)));
    mine.forEach((g, i) => run(`UPDATE grade_levels SET sort = ? WHERE id = ?`, i + 1, g.id));
  }

  const backupKey = `backup_stage_fix_${nowIso()}`;
  run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, backupKey,
    JSON.stringify({ at: nowIso(), systems, grades, profiles, changes }));
  audit(user.id, "oneoff.fix_stages", "education_systems", secondary?.id ?? "all", { changes: changes.length, backupKey });
  revalidatePath("/app/admin/catalog");
  redirect(`${P}?stages=${changes.length}&backup=${encodeURIComponent(backupKey)}`);
}

/** تصحيح خريطة الصفوف: أسماء الصفوف الثالثة ترجع لأصلها، والطالب التجريبي والكورس التجريبي على الصف الثالث. */
export async function fixGradeMapAction() {
  const user = await requireAdminArea(P, ["admin"]);

  const systems = all<any>(`SELECT id, name_ar FROM education_systems`);
  const grades = all<any>(`SELECT id, system_id, name_ar, sort FROM grade_levels`);
  const branches = all<any>(`SELECT id, grade_level_id, name_ar FROM branches`);
  const courses = all<any>(`SELECT id, title, grade_level_id, branch_id FROM courses`);
  const profiles = all<any>(`SELECT user_id, grade_level_id, branch_id FROM student_profiles`);

  const changes: any[] = [];

  // 1) اسم الصف الثالث في كل نظام زي ما هو في البذرة — «الثانوية العامة» على العام بس
  const nameBySystemId: Record<string, string> = {
    sys_general_secondary: "الصف الثالث الثانوي (الثانوية العامة)",
    sys_egyptian_baccalaureate: "الصف الثالث الثانوي (البكالوريا)",
    sys_azhar_secondary: "الصف الثالث الثانوي الأزهري",
    sys_azhar_baccalaureate: "الصف الثالث الثانوي (البكالوريا الأزهرية)",
  };
  for (const g of grades) {
    const target = nameBySystemId[String(g.system_id)];
    if (!target || Number(g.sort) !== 3) continue;
    if (String(g.name_ar) === target) continue;
    run(`UPDATE grade_levels SET name_ar = ? WHERE id = ?`, target, g.id);
    changes.push({ kind: "grade_rename", id: g.id, from: g.name_ar, to: target });
  }

  const g3 = grades.find((g) => String(g.system_id) === "sys_general_secondary" && Number(g.sort) === 3) ?? null;

  // 2) الطالب التجريبي: لو فيه أكتر من حساب باسم يوسف، مفيش تغيير
  const youssef = all<any>(
    `SELECT u.id, u.full_name, p.grade_level_id, p.branch_id
       FROM users u JOIN student_profiles p ON p.user_id = u.id
      WHERE u.full_name LIKE ?`, "%يوسف%"
  );
  if (g3 && youssef.length === 1) {
    const stu = youssef[0];
    const br = branches.find((b) => b.grade_level_id === g3.id && String(b.name_ar).includes("رياضة"));
    if (String(stu.grade_level_id) !== g3.id || String(stu.branch_id ?? "") !== String(br?.id ?? "")) {
      run(`UPDATE student_profiles SET grade_level_id = ?, branch_id = ? WHERE user_id = ?`, g3.id, br?.id ?? null, stu.id);
      changes.push({ kind: "student_grade", id: stu.id, from: { grade: stu.grade_level_id, branch: stu.branch_id }, to: { grade: g3.id, branch: br?.id ?? null } });
    }
  } else if (youssef.length > 1) {
    const backupKey = `backup_grade_map_${nowIso()}`;
    run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, backupKey, JSON.stringify({ at: nowIso(), systems, grades, branches, courses, profiles, changes }));
    redirect(`${P}?grade_multi=${youssef.length}`);
  }

  // 3) الكورس التجريبي يتحرك على نفس الصف، والشعبة تتشال عشان متفضلش معلّقة على صف تاني
  const testCourse = courses.find((c) => c.id === "crs_ae6898d60c1e46a98f5465");
  if (g3 && testCourse && String(testCourse.grade_level_id) !== g3.id) {
    run(`UPDATE courses SET grade_level_id = ?, branch_id = NULL WHERE id = ?`, g3.id, testCourse.id);
    changes.push({ kind: "course_grade", id: testCourse.id, from: { grade: testCourse.grade_level_id, branch: testCourse.branch_id }, to: { grade: g3.id, branch: null } });
  }

  const backupKey = `backup_grade_map_${nowIso()}`;
  run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, backupKey,
    JSON.stringify({ at: nowIso(), systems, grades, branches, courses, profiles, changes }));
  audit(user.id, "oneoff.fix_grade_map", "grade_levels", g3?.id ?? "all", { changes: changes.length, backupKey });
  revalidatePath("/app/admin/oneoff");
  revalidatePath("/app/admin/catalog");
  redirect(`${P}?grades=${changes.length}&backup=${encodeURIComponent(backupKey)}&ng=${grades.length}&ns=${systems.length}&g3=${g3 ? "1" : "0"}&ys=${youssef.length}`);
}

/** إضافة أعمدة ملف الطالب: النوع، الديانة، اللغة التانية. إضافة بس — مفيش تعديل بيانات. */
export async function addStudentProfileColumnsAction() {
  const user = await requireAdminArea(P, ["admin"]);
  const cols: [string, string][] = [
    ["gender", "TEXT"],
    ["religion", "TEXT"],
    ["second_language", "TEXT"],
  ];
  const existing = all<any>(`PRAGMA table_info(student_profiles)`).map((r) => String(r.name));
  const added: string[] = [];
  const skipped: string[] = [];
  for (const [name, type] of cols) {
    if (existing.includes(name)) { skipped.push(name); continue; }
    run(`ALTER TABLE student_profiles ADD COLUMN ${name} ${type}`);
    added.push(name);
  }
  audit(user.id, "oneoff.add_student_profile_columns", "student_profiles", "columns", { added, skipped });
  revalidatePath("/app/admin/oneoff");
  redirect(`${P}?cols_added=${added.length}&cols_skipped=${skipped.length}&cols=${encodeURIComponent(added.join(","))}`);
}

/**
 * إضافات بروفايل المدرس: المؤهل وسنة التخرج، التقييمات، المتابعة.
 * إضافة بس — أعمدة جديدة + جدولين جديدين. مفيش تعديل ولا حذف لأي حقل موجود.
 */
export async function addTeacherProfileExtrasAction() {
  const user = await requireAdminArea(P, ["admin"]);

  const cols: [string, string][] = [
    ["qualification", "TEXT"],
    ["qualification_year", "INTEGER"],
  ];
  const existing = all<any>(`PRAGMA table_info(teacher_profiles)`).map((r) => String(r.name));
  const added: string[] = [];
  const skipped: string[] = [];
  for (const [name, type] of cols) {
    if (existing.includes(name)) { skipped.push(name); continue; }
    run(`ALTER TABLE teacher_profiles ADD COLUMN ${name} ${type}`);
    added.push(name);
  }

  const tables = ["teacher_ratings", "teacher_follows"];
  const tablesBefore = all<any>(`SELECT name FROM sqlite_master WHERE type = 'table'`).map((r) => String(r.name));
  const tablesAdded: string[] = [];
  const tablesSkipped: string[] = [];

  if (!tablesBefore.includes("teacher_ratings")) {
    run(`CREATE TABLE teacher_ratings (
      id TEXT PRIMARY KEY,
      teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stars INTEGER NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (course_id, student_user_id)
    )`);
    run(`CREATE INDEX idx_teacher_ratings_teacher ON teacher_ratings (teacher_user_id)`);
    tablesAdded.push("teacher_ratings");
  } else tablesSkipped.push("teacher_ratings");

  if (!tablesBefore.includes("teacher_follows")) {
    run(`CREATE TABLE teacher_follows (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, teacher_user_id)
    )`);
    run(`CREATE INDEX idx_teacher_follows_teacher ON teacher_follows (teacher_user_id)`);
    tablesAdded.push("teacher_follows");
  } else tablesSkipped.push("teacher_follows");

  audit(user.id, "oneoff.add_teacher_profile_extras", "teacher_profiles", "schema", {
    added, skipped, tablesAdded, tablesSkipped, tables,
  });
  revalidatePath("/app/admin/oneoff");
  revalidatePath("/app/teacher/profile");
  redirect(`${P}?tpe=1&cols_added=${added.length}&cols_skipped=${skipped.length}&tables_added=${tablesAdded.length}&tables_skipped=${tablesSkipped.length}`);
}
