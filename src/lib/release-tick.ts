/**
 * tick نزول المحاضرات: بيتشغّل من الخارج (مجدول مجاني) على endpoint محمي بسيكرت.
 * كل اللي بيعمله: يبص على المحاضرات اللي موعد نزولها عدّى في آخر نافذة زمنية،
 * ويعمل إشعار للطالب وولي الأمر من نفس المكان — بقيد unique يمنع التكرار.
 * مفيش أي كتابة في مسار طلب الطالب، ومفيش اعتماد على الإشعار في فتح المحاضرة.
 */
import { all, get, id, nowIso, run } from "./db";
import { notify } from "./system";
import { releaseAtFor } from "./release";
import { parseWhen } from "./when";
import { verifiedParentsOf } from "./parent-links";
import { sharesProgress } from "./student";
import { runStorageTick } from "./storage";

export type TickResult = { notified: number; skipped: number; lectures: number; error?: string };

export function runReleaseTick(nowMs = Date.now()): TickResult {
  const out: TickResult = { notified: 0, skipped: 0, lectures: 0 };
  try {
    const courses = all<any>(`SELECT * FROM courses WHERE status = 'published'`);
    for (const course of courses) {
      const lectures = all<any>(
        `SELECT l.id, l.title FROM lectures l JOIN course_units u ON u.id = l.unit_id
          WHERE u.course_id = ? AND l.is_published = 1
          ORDER BY u.position, l.position, l.id`, course.id
      );
      lectures.forEach((lecture, index) => {
        const rel = releaseAtFor(course, lecture.id, index + 1);
        const when = rel.at ? parseWhen(rel.at) : null;
        // أي محاضرة موعدها عدّى ولسه مااتعملهاش إشعار بتتعمل مرة واحدة — حتى لو الـtick
        // كان واقف ساعة أو يوم. التكرار بيمنعه قيد unique في release_notifications،
        // ومفيش نافذة زمنية بترمي اللي فات.
        if (!when || when.at > nowMs) return;
        out.lectures++;
        const students = all<any>(
          `SELECT student_user_id AS uid FROM enrollments WHERE course_id = ? AND status = 'active'`, course.id
        );
        for (const s of students) {
          const targets: { uid: string; link: string }[] = [
            { uid: s.uid, link: `/app/student/courses/${course.id}` },
          ];
          // ولي الأمر بياخد نفس الإشعار في نفس اللحظة، بنفس الدالة.
          if (sharesProgress(s.uid)) {
            for (const pid of verifiedParentsOf(s.uid)) {
              targets.push({ uid: pid, link: `/app/parent/children/${s.uid}` });
            }
          }
          for (const t of targets) {
            const done = get<any>(`SELECT 1 AS x FROM release_notifications WHERE lecture_id = ? AND user_id = ?`, lecture.id, t.uid);
            if (done) { out.skipped++; continue; }
            run(`INSERT INTO release_notifications (id, lecture_id, user_id, created_at) VALUES (?,?,?,?)`,
              id("reln"), lecture.id, t.uid, nowIso());
            notify(t.uid, "lecture_released", `المحاضرة نزلت: ${lecture.title}`, course.title, t.link);
            out.notified++;
          }
        }
      });
    }
  } catch (e) {
    out.error = e instanceof Error ? e.message : "فشل غير معروف";
  }
  // نفس الـtick بيشغّل تنبيهات التخزين (80%/95%/انتهاء) — من غير مجدول تاني.
  try {
    const st = runStorageTick(nowMs);
    if (st.sent) out.notified += st.sent;
  } catch { /* مش حرج */ }
  return out;
}
