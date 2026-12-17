"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { all, get, id, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";
import { fixCatalog } from "@/lib/catalog-fix";

const P = "/app/admin/oneoff";

/**
 * تعديل بيانات لمرة واحدة — بيتنفذ بضغطة من المالك بس.
 * مفيش أي كتابة وقت فتح الصفحة، ولا في مسار الإقلاع، ولا مع أول طلب.
 */
export async function resetUnlockGatesAction() {
  const user = await requireRoles(["admin"], P);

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
  const user = await requireRoles(["admin"], P);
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
  const user = await requireRoles(["admin"], P);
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
 * حذف المادة التجريبية «اختبار البقاء ١٠» — بأمر المالك.
 * الحماية: نسخة احتياطية كاملة في إعدادات التطبيق، تحويل اختيارات الطلاب،
 * والحذف بالمُعرّف بالظبط. لو لقى أكتر من صف بنفس الاسم بيقف ويسيب القرار للمالك.
 */
export async function removeTestSubjectAction() {
  const user = await requireRoles(["admin"], P);
  const names = ["اختبار البقاء ١٠", "اختبار البقاء 10"];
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
 * التطبيق قبل الحذف، وبيمسح بالمُعرّف بالظبط (رسايل ← مرفقات ← تذكرة).
 * لو لقى محادثة لصاحبها حساب حقيقي بيقف وما بيمسحش حاجة.
 */
export async function deleteDemoConversationsAction() {
  const user = await requireRoles(["admin"], P);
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
