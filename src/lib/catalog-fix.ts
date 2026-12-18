import { all, get, id, nowIso, run, tx } from "./db";
import { countN } from "@/lib/format";

/**
 * إصلاح كتالوج المواد والتخصصات — بيتشغل بأمر من الإدارة (شاشة oneoff)، مش مع
 * الإقلاع ولا أول طلب. آمن لو اتشغل أكتر من مرة: بيضيف الناقص بس، وبيحفظ نسخة
 * من أي صف بيتمسح في إعدادات التطبيق قبل الحذف.
 */

/** المواد الأساسية اللي أي نظام تعليمي لازم تكون فيها. */
export const REQUIRED_SUBJECTS = [
  "اللغة العربية",
  "اللغة الإنجليزية",
  "اللغة الفرنسية",
  "اللغة الألمانية",
  "اللغة الإيطالية",
  "اللغة الإسبانية",
  "الرياضيات",
  "الفيزياء",
  "الكيمياء",
  "الأحياء",
  "العلوم",
  "الدراسات الاجتماعية",
  "التاريخ",
  "الجغرافيا",
  "الفلسفة والمنطق",
  "علم النفس والاجتماع",
  "التربية الدينية الإسلامية",
  "التربية الدينية المسيحية",
  "الحاسب الآلي",
];

/** أسماء مكررة لازم تندمج في مادة واحدة. */
const MATH_DUPLICATES = ["الرياضيات البحتة", "الرياضيات التطبيقية"];

const TEST_SUBJECTS = ["اختبار البقاء 10"];

const CODE_BY_NAME: Record<string, string> = {
  "اللغة العربية": "arabic", "اللغة الإنجليزية": "english", "اللغة الفرنسية": "french",
  "اللغة الألمانية": "german", "اللغة الإيطالية": "italian", "اللغة الإسبانية": "spanish",
  "الرياضيات": "math", "الفيزياء": "physics", "الكيمياء": "chemistry", "الأحياء": "biology",
  "العلوم": "science", "الدراسات الاجتماعية": "social", "التاريخ": "history",
  "الجغرافيا": "geography", "الفلسفة والمنطق": "philosophy", "علم النفس والاجتماع": "psychology",
  "التربية الدينية الإسلامية": "religion_islamic", "التربية الدينية المسيحية": "religion_christian",
  "الحاسب الآلي": "computer",
};

export type CatalogFixReport = {
  subjectsAdded: number;
  subjectsMerged: number;
  subjectsRemoved: number;
  specialtiesMerged: number;
  specialtiesAdded: number;
  notes: string[];
  backupKey: string | null;
};

/** تشخيص للقراءة بس — الصفحة بتعرضه قبل ما حد يدوس. */
export function catalogFixPreview() {
  const systems = all<any>(`SELECT id, name_ar FROM education_systems ORDER BY sort`);
  const missing: { system: string; name: string }[] = [];
  for (const sys of systems) {
    const have = new Set(all<any>(`SELECT name_ar FROM subjects WHERE system_id = ?`, sys.id).map((r) => r.name_ar));
    for (const name of REQUIRED_SUBJECTS) if (!have.has(name)) missing.push({ system: sys.name_ar, name });
  }
  const dups = all<any>(`SELECT id, name_ar, system_id FROM subjects WHERE name_ar IN (${MATH_DUPLICATES.map(() => "?").join(",")})`, ...MATH_DUPLICATES);
  const tests = all<any>(`SELECT id, name_ar, system_id FROM subjects WHERE name_ar IN (${TEST_SUBJECTS.map(() => "?").join(",")})`, ...TEST_SUBJECTS);
  const specDups = all<any>(`SELECT specialty AS name_ar, COUNT(*) c FROM teacher_profiles WHERE specialty LIKE '%البحتة%' OR specialty LIKE '%التطبيقية%' GROUP BY specialty`);
  const specCount = Number(get<any>(`SELECT COUNT(DISTINCT specialty) c FROM teacher_profiles WHERE specialty IS NOT NULL AND specialty <> ''`)?.c ?? 0);
  return { systems, missing, dups, tests, specDups, specCount };
}


/**
 * قبل حذف أي مادة: أي طالب مختارها بيتحوّل للمادة الأم.
 * `student_subjects.subject_id` عليه مفتاح خارجي، فالحذف من غير التحويل ده
 * بيرمي FOREIGN KEY constraint failed ويوقف الإصلاح في نصه.
 */
function repointStudentSubjects(fromId: string, toId: string | null) {
  if (toId) {
    run(`INSERT OR IGNORE INTO student_subjects (student_user_id, subject_id)
         SELECT student_user_id, ? FROM student_subjects WHERE subject_id = ?`, toId, fromId);
  }
  run(`DELETE FROM student_subjects WHERE subject_id = ?`, fromId);
}

/** حذف مادة بأمان: بترجع رسالة لو فيه حاجة لسه مربوطة بيها بدل ما توقف كل الإصلاح. */
function deleteSubjectSafely(subjectId: string, toId: string | null): string | null {
  repointStudentSubjects(subjectId, toId);
  try {
    run(`DELETE FROM subjects WHERE id = ?`, subjectId);
    return null;
  } catch (e: any) {
    return String(e?.message ?? e);
  }
}

export function fixCatalog(): CatalogFixReport {
  const report: CatalogFixReport = {
    subjectsAdded: 0, subjectsMerged: 0, subjectsRemoved: 0,
    specialtiesMerged: 0, specialtiesAdded: 0, notes: [], backupKey: null,
  };
  const backup: any = { at: nowIso(), subjects: [] as any[], specialties: [] as any[], courses: [] as any[] };
  const systems = all<any>(`SELECT id, name_ar FROM education_systems ORDER BY sort`);

  tx(() => {
    for (const sys of systems) {
      const existing = all<any>(`SELECT * FROM subjects WHERE system_id = ?`, sys.id);
      const byName = new Map(existing.map((s) => [String(s.name_ar).trim(), s]));

      // 1) الناقص: بيتضاف مرة واحدة بس.
      for (const name of REQUIRED_SUBJECTS) {
        if (byName.has(name)) continue;
        const code = CODE_BY_NAME[name] ?? "subject";
        run(`INSERT INTO subjects (id, system_id, name_ar, code, sort) VALUES (?,?,?,?,?)`,
          id("sub"), sys.id, name, code, 0);
        report.subjectsAdded += 1;
      }

      // 2) دمج الرياضيات: الكورسات بتتحول للمادة الأم، وبعدها الصفوف المكررة بتتشال.
      const mathMain = get<any>(`SELECT * FROM subjects WHERE system_id = ? AND name_ar = 'الرياضيات'`, sys.id);
      for (const dupName of MATH_DUPLICATES) {
        const dup = get<any>(`SELECT * FROM subjects WHERE system_id = ? AND name_ar = ?`, sys.id, dupName);
        if (!dup) continue;
        const used = all<any>(`SELECT id, title FROM courses WHERE subject_id = ?`, dup.id);
        backup.subjects.push(dup);
        backup.courses.push(...used);
        if (mathMain) {
          run(`UPDATE courses SET subject_id = ? WHERE subject_id = ?`, mathMain.id, dup.id);
        }
        const err = deleteSubjectSafely(dup.id, mathMain?.id ?? null);
        if (err) { report.notes.push(`«${dupName}» متشالتش: ${err}`); continue; }
        report.subjectsMerged += 1;
      }

      // 3) المواد التجريبية: بتتشال بس لو مش مربوطة بكورس.
      for (const testName of TEST_SUBJECTS) {
        const row = get<any>(`SELECT * FROM subjects WHERE system_id = ? AND name_ar = ?`, sys.id, testName);
        if (!row) continue;
        const used = all<any>(`SELECT id, title FROM courses WHERE subject_id = ?`, row.id);
        if (used.length > 0) {
          report.notes.push(`المادة التجريبية «${testName}» فيها ${countN(used.length, "course")} — متشالتش.`);
          continue;
        }
        backup.subjects.push(row);
        const err = deleteSubjectSafely(row.id, null);
        if (err) { report.notes.push(`«${testName}» متشالتش: ${err}`); continue; }
        report.subjectsRemoved += 1;
      }

      // 4) الترتيب أبجديًا داخل كل نظام.
      const rows = all<any>(`SELECT id, name_ar FROM subjects WHERE system_id = ?`, sys.id)
        .sort((a, b) => String(a.name_ar).localeCompare(String(b.name_ar), "ar"));
      rows.forEach((r, i) => run(`UPDATE subjects SET sort = ? WHERE id = ?`, i + 1, r.id));
    }

    // 5) تخصص المدرس: مادة واحدة لكل تخصص، والبحتة/التطبيقية بتصير «الرياضيات».
    //     التخصص متخزن نص في teacher_profiles.specialty، مش في جدول الفريلانسر
    //     (الجدول ده لخدمات الفريلانسر زي المونتاج والتصميم، ومش مكان مواد الدراسة).
    for (const name of MATH_DUPLICATES) {
      const used = all<any>(`SELECT user_id, specialty FROM teacher_profiles WHERE specialty = ?`, name);
      if (used.length === 0) continue;
      backup.specialties.push(...used);
      run(`UPDATE teacher_profiles SET specialty = 'الرياضيات' WHERE specialty = ?`, name);
      report.specialtiesMerged += used.length;
    }
  });

  // نسخة احتياطية من أي حاجة اتغيرت — بتتحفظ في إعدادات التطبيق.
  if (backup.subjects.length || backup.specialties.length || backup.courses.length) {
    const key = `backup_catalog_fix_${nowIso()}`;
    run(`INSERT INTO app_settings (key, value) VALUES (?,?)`, key, JSON.stringify(backup));
    report.backupKey = key;
  }
  return report;
}
