/**
 * مواعيد الواجبات والامتحانات للطالب: بيقرا إعدادات كل تقييم في كورساته
 * ويطلع أحداث (يفتح / آخر موعد) — من غير أي مكتبة خارجية.
 */
import { all } from "./db";
import { parseSettings } from "./assessment";
import { allDayKey } from "./tz";

export type ReleaseEvent = {
  id: string; title: string; courseTitle: string; at: string; href: string; kind: "lecture" | "event";
  /** مناسبة يوم كامل: ممنوع يظهر معاها أي ساعة. */
  allDay?: boolean;
};

/** نزول المحاضرات (من جدول النزول) + مناسبات الإدارة — للطالب في كورساته بس. */
export function studentReleases(userId: string): ReleaseEvent[] {
  const out: ReleaseEvent[] = [];
  try {
    const { releaseAtFor } = require("./release") as typeof import("./release");
    const courses = all<any>(
      `SELECT c.* FROM courses c JOIN enrollments e ON e.course_id = c.id
        WHERE e.student_user_id = ? AND e.status = 'active' AND c.status = 'published'`, userId
    );
    for (const c of courses) {
      const lectures = all<any>(
        `SELECT l.id, l.title FROM lectures l JOIN course_units u ON u.id = l.unit_id
          WHERE u.course_id = ? AND l.is_published = 1 ORDER BY u.position, l.position, l.id`, c.id
      );
      lectures.forEach((l, i) => {
        const rel = releaseAtFor(c, l.id, i + 1);
        if (!rel.at) return;
        out.push({ id: l.id, title: l.title, courseTitle: c.title, at: rel.at, href: `/app/student/courses/${c.id}`, kind: "lecture" });
      });
    }
  } catch { /* الجدول لسه مش متظبط */ }
  try {
    const events = all<any>(`SELECT id, day, title, note FROM platform_events`);
    for (const ev of events) {
      // المناسبة يوم كامل: بناخد تاريخ مصر من allDayKey (بتشيل أي وقت قديم متخزّن)
      // فمفيش ساعة تظهر معاها ولا اليوم بيزحف.
      const day = allDayKey(ev.day);
      if (!day) continue;
      out.push({ id: ev.id, title: ev.title, courseTitle: ev.note ?? "", at: day, href: "", kind: "event", allDay: true });
    }
  } catch { /* جدول المناسبات لسه مش موجود */ }
  return out;
}

export type CalEvent = {
  id: string;
  title: string;
  courseTitle: string;
  kind: string;
  opensAt: string | null;
  closesAt: string | null;
};

export function studentCalendar(userId: string): CalEvent[] {
  const rows = all<any>(
    `SELECT a.id, a.title, a.kind, a.current_version_id, c.title AS course_title, v.settings_json
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
       LEFT JOIN assessment_versions v ON v.id = a.current_version_id
      WHERE a.status = 'published'
      ORDER BY a.created_at DESC`, userId
  );
  const out: CalEvent[] = [];
  for (const r of rows) {
    const s = parseSettings(r.settings_json ?? "{}");
    if (!s.opens_at && !s.closes_at) continue;
    out.push({ id: r.id, title: r.title, courseTitle: r.course_title, kind: r.kind, opensAt: s.opens_at, closesAt: s.closes_at });
  }
  return out;
}

/** تاريخ محلي بصيغة YYYY-MM-DD بدون أي تحويل لمنطقة تانية. */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export { cairoDayKey } from "./tz";

export function startOfWeek(d: Date): Date {
  // الأسبوع بيبدأ السبت في مصر — الحساب على تقويم UTC واليوم مقروء بتوقيت مصر
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const diff = (x.getUTCDay() + 1) % 7;
  x.setUTCDate(x.getUTCDate() - diff);
  return x;
}
