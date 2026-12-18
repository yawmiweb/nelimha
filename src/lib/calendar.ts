/**
 * مواعيد الواجبات والامتحانات للطالب: بيقرا إعدادات كل تقييم في كورساته
 * ويطلع أحداث (يفتح / آخر موعد) — من غير أي مكتبة خارجية.
 */
import { all } from "./db";
import { parseSettings } from "./assessment";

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

export function startOfWeek(d: Date): Date {
  // الأسبوع بيبدأ السبت في مصر
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (x.getDay() + 1) % 7;
  x.setDate(x.getDate() - diff);
  return x;
}
