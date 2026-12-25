/**
 * تعبئة كورسات الديمو الموجودة: بضيف لكل كورس ديمو منشور وحدة ومحاضرة منشورة وقسم،
 * ولو العنوان مش بيقول صفه بخليه يقوله. مابلمسش أي حساب ولا طلب ولا كورس حقيقي.
 * الاستخدام: DATABASE_PATH=/path/nelimha.db node scripts/backfill-demo-courses.mjs [--apply]
 */
import Database from "better-sqlite3";

const path = process.env.DATABASE_PATH;
if (!path) { console.error("DATABASE_PATH مطلوب"); process.exit(1); }
const apply = process.argv.includes("--apply");
const db = new Database(path, { readonly: !apply });
const now = new Date().toISOString();

const rows = db.prepare(`
  SELECT c.id, c.title, c.grade_level_id, g.name_ar AS grade_name
  FROM courses c
  JOIN users u ON u.id = c.teacher_user_id AND u.is_demo = 1
  LEFT JOIN grade_levels g ON g.id = c.grade_level_id
  WHERE c.status = 'published'
`).all();

const report = [];
const tx = db.transaction(() => {
  for (const c of rows) {
    const lec = db.prepare(`
      SELECT COUNT(*) AS n FROM lectures l
      JOIN course_units cu ON cu.id = l.unit_id
      WHERE cu.course_id = ? AND l.is_published = 1`).get(c.id).n;
    const actions = [];
    if (lec === 0) {
      const unitId = `unit_${c.id}_bf`;
      const lecId = `lec_${c.id}_bf`;
      const secId = `sec_${c.id}_bf`;
      db.prepare(`INSERT OR IGNORE INTO course_units (id, course_id, title, position) VALUES (?,?,?,1)`).run(unitId, c.id, "الوحدة الأولى");
      db.prepare(`INSERT OR IGNORE INTO lectures (id, unit_id, title, summary, position, is_published, open_all, updated_at) VALUES (?,?,?,?,1,1,0,?)`)
        .run(lecId, unitId, "المحاضرة الأولى", "مقدمة الكورس وخطة المذاكرة.", now);
      db.prepare(`INSERT OR IGNORE INTO lecture_sections (id, lecture_id, title, position, is_visible) VALUES (?,?,?,1,1)`)
        .run(secId, lecId, "المقدمة");
      actions.push("+ وحدة ومحاضرة وقسم");
    }
    const gradeShort = (c.grade_name || "").replace(/^الصف\s+/, "");
    if (gradeShort && !c.title.includes(gradeShort)) {
      const nextTitle = `${c.title.replace(/،\s*$/, "")}، ${gradeShort}`;
      db.prepare(`UPDATE courses SET title = ? WHERE id = ?`).run(nextTitle, c.id);
      actions.push(`العنوان: «${c.title}» → «${nextTitle}»`);
    }
    if (actions.length) report.push(`${c.id}: ${actions.join(" · ")}`);
  }
});

if (apply) tx();
if (!apply) {
  // قراءة فقط: بنعدّ اللي محتاج تغيير من غير ما نكتب
  const needs = rows.filter((c) => {
    const lec = db.prepare(`SELECT COUNT(*) AS n FROM lectures l JOIN course_units cu ON cu.id = l.unit_id WHERE cu.course_id = ? AND l.is_published = 1`).get(c.id).n;
    const gradeShort = (c.grade_name || "").replace(/^الصف\s+/, "");
    return lec === 0 || (gradeShort && !c.title.includes(gradeShort));
  });
  console.log(`كورسات ديمو منشورة: ${rows.length} · محتاجة تغيير: ${needs.length}`);
  for (const c of needs) console.log(`- ${c.id} | ${c.title} | ${c.grade_name}`);
  console.log("شغّل بـ--apply للتنفيذ");
  db.close();
} else {
  console.log(`كورسات ديمو منشورة: ${rows.length} · اتغيّرت: ${report.length}`);
  report.forEach((r) => console.log("- " + r));
  db.close();
}
