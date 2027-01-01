import { all, get, nowIso, run } from "./db";

/**
 * خطوة واحدة بتشتغل أول ما التطبيق يقوم، مرة واحدة في عمر قاعدة البيانات:
 * بتضيف لكل كورس ديمو منشور وحدة ومحاضرة منشورة وقسم، عشان الكورس المعروض
 * في الديمو ما يبقاش منشور وفاضي. العلامة بتتكتب في app_settings، ولو
 * العلامة موجودة الخطوة مابتعملش حاجة. أي خطأ بيتكتب في اللوج ومابيوقفش التطبيق.
 */
const MARK = "demo_courses_backfill_v1";
let ran = false;

export function ensureDemoCoursesBackfill() {
  if (ran) return;
  ran = true;
  try {
    const done = get<any>(`SELECT value FROM app_settings WHERE key = ?`, MARK);
    if (done?.value) return;
    const courses = all<any>(
      `SELECT c.id, c.title, g.name_ar AS grade_name
         FROM courses c
         JOIN users u ON u.id = c.teacher_user_id AND u.is_demo = 1
         LEFT JOIN grade_levels g ON g.id = c.grade_level_id
        WHERE c.status = 'published'`
    );
    let touched = 0;
    for (const c of courses) {
      const lec = get<any>(
        `SELECT COUNT(*) AS n FROM lectures l JOIN course_units cu ON cu.id = l.unit_id
          WHERE cu.course_id = ? AND l.is_published = 1`, c.id
      )?.n ?? 0;
      if (lec === 0) {
        run(`INSERT OR IGNORE INTO course_units (id, course_id, title, position) VALUES (?,?,?,1)`,
          `unit_${c.id}_bf`, c.id, "الوحدة الأولى");
        run(`INSERT OR IGNORE INTO lectures (id, unit_id, title, summary, position, is_published, open_all, updated_at)
             VALUES (?,?,?,?,1,1,0,?)`,
          `lec_${c.id}_bf`, `unit_${c.id}_bf`, "المحاضرة الأولى", "مقدمة الكورس وخطة المذاكرة.", nowIso());
        run(`INSERT OR IGNORE INTO lecture_sections (id, lecture_id, title, position, is_visible) VALUES (?,?,?,1,1)`,
          `sec_${c.id}_bf`, `lec_${c.id}_bf`, "المقدمة");
        touched += 1;
      }
      const gradeShort = String(c.grade_name ?? "").replace(/^الصف\s+/, "");
      if (gradeShort && !String(c.title).includes(gradeShort)) {
        run(`UPDATE courses SET title = ? WHERE id = ?`, `${String(c.title).replace(/،\s*$/, "")}، ${gradeShort}`, c.id);
        touched += 1;
      }
    }
    run(`INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      MARK, `${nowIso()} · كورسات: ${courses.length} · تغييرات: ${touched}`);
    console.log(`  تعبئة كورسات الديمو: كورسات ${courses.length} · تغييرات ${touched}`);
  } catch (e) {
    console.error("  ⚠ تعبئة كورسات الديمو ماحصلتش: " + (e as Error).message);
  }
}
