import { all } from "@/lib/db";

/** الأسئلة اللي ليها صورة صفحة وملهاش مفتاح إجابة ولا تصحيح يدوي */
export function questionsWithoutKey() {
  return all<any>(
    `SELECT q.id, q.position, q.correct_key, a.title,
            (SELECT COUNT(*) FROM assessment_question_pages qp WHERE qp.question_id = q.id) AS pages
       FROM assessment_questions q
       JOIN assessment_versions v ON v.id = q.version_id
       JOIN assessments a ON a.id = v.assessment_id
      WHERE (q.correct_key IS NULL OR TRIM(q.correct_key) = '') AND q.requires_manual = 0
        AND (SELECT COUNT(*) FROM assessment_question_pages qp WHERE qp.question_id = q.id) > 0
      ORDER BY a.title, q.position`
  );
}

