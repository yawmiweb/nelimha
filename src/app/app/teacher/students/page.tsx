import Link from "next/link";
import { Empty, PageHead, Progress, StatusBadge } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { courseProgress } from "@/lib/student";
import { fmtDate, pct, ar } from "@/lib/format";
import { Users } from "@/components/icons";
import { AccountId } from "@/components/AccountId";
import { idOf } from "@/lib/account-id";

const SEGS: { key: string; label: string; hint: string }[] = [
  { key: "all", label: "كل الطلاب", hint: "كل المشتركين في كورساتك" },
  { key: "top", label: "الأوائل", hint: "متوسط عالي، من 65 وفوق" },
  { key: "behind", label: "متأخرون", hint: "سلّموا ومتوسطهم أقل من 60" },
  { key: "never", label: "لم يدخلوا", hint: "مشترك ومفتحش أي محتوى" },
  { key: "unpaid", label: "غير مدفوعين", hint: "لا يوجد اشتراك مؤكد" },
];

export default async function TeacherStudents({ searchParams }: { searchParams: Promise<{ seg?: string; course?: string }> }) {
  const sp = await searchParams;
  const seg = SEGS.some((s) => s.key === sp.seg) ? sp.seg! : "all";
  const user = await requireTeacherArea("/app/teacher/students", ["teacher", "teacher_team", "admin", "academy"]);
  const rows = all<any>(
    `SELECT u.id, u.full_name, u.phone, c.id AS course_id, c.title AS course_title, e.starts_at, e.expires_at, e.status,
            (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = u.id AND at.status <> 'in_progress') AS attempts,
            (SELECT COALESCE(AVG(at.score * 100.0 / NULLIF(at.max_score,0)),0) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = u.id AND at.status <> 'in_progress') AS avg_score,
            (SELECT COUNT(*) FROM content_completions cc WHERE cc.user_id = u.id) AS completions,
            (SELECT COUNT(*) FROM subscription_orders o WHERE o.course_id = c.id AND o.student_user_id = u.id AND o.status = 'confirmed') AS paid,
            (SELECT GROUP_CONCAT(r.role) FROM user_roles r WHERE r.user_id = u.id) AS roles
     FROM enrollments e JOIN users u ON u.id = e.student_user_id JOIN courses c ON c.id = e.course_id
     WHERE c.teacher_user_id = ?
       -- حسابات الإدارة والدعم والمدرسين مش طلاب، فمش بتظهر في قايمة طلاب المدرس
       AND NOT EXISTS (SELECT 1 FROM user_roles r2 WHERE r2.user_id = u.id AND r2.role IN ('admin','support','teacher','teacher_team'))
     ORDER BY e.created_at DESC`, user.id
  );

  const myCourses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const courseFilter = myCourses.some((c) => c.id === sp.course) ? sp.course! : "all";
  const inCourse = courseFilter === "all" ? rows : rows.filter((r) => r.course_id === courseFilter);

  // صف واحد لكل طالب، الأرقام كلها من نفس المصدر اللي الجدول بيعرضه.
  const groupedAll = (() => {
    const byStudent = new Map<string, any>();
    for (const r of inCourse) {
      const prog = courseProgress(r.id, r.course_id);
      const cur = byStudent.get(r.id) ?? {
        id: r.id, full_name: r.full_name, phone: r.phone, roles: r.roles,
        courses: 0, attempts: 0, completions: 0, paid: 0, avg_sum: 0, avg_n: 0, percent_sum: 0,
      };
      cur.courses += 1;
      cur.attempts += Number(r.attempts ?? 0);
      cur.completions += Number(r.completions ?? 0);
      cur.paid += Number(r.paid ?? 0);
      if (Number(r.attempts ?? 0) > 0) { cur.avg_sum += Number(r.avg_score ?? 0); cur.avg_n += 1; }
      cur.percent_sum += Number(prog.percent ?? 0);
      byStudent.set(r.id, cur);
    }
    return [...byStudent.values()].map((g) => ({
      ...g,
      avg_score: g.avg_n ? g.avg_sum / g.avg_n : 0,
      percent: g.courses ? g.percent_sum / g.courses : 0,
    }));
  })();

  const segMatch = (r: any) => {
    if (seg === "top") return r.avg_score >= 65;
    if (seg === "behind") return r.attempts > 0 && r.avg_score < 60;
    if (seg === "never") return r.completions === 0;
    if (seg === "unpaid") return r.paid === 0;
    return true;
  };

  const isAllCourses = courseFilter === "all";
  const grouped = groupedAll.filter(segMatch);
  const filtered = inCourse.filter(segMatch);
  const countBase: any[] = isAllCourses ? groupedAll : inCourse;
  const counts: Record<string, number> = {
    all: countBase.length,
    top: countBase.filter((r) => r.avg_score >= 65).length,
    behind: countBase.filter((r) => r.attempts > 0 && r.avg_score < 60).length,
    never: countBase.filter((r) => r.completions === 0).length,
    unpaid: countBase.filter((r) => r.paid === 0).length,
  };
  const qs = (o: { seg?: string; course?: string }) => {
    const params = new URLSearchParams();
    const nextSeg = o.seg ?? seg;
    const nextCourse = o.course ?? courseFilter;
    if (nextSeg !== "all") params.set("seg", nextSeg);
    if (nextCourse !== "all") params.set("course", nextCourse);
    const s = params.toString();
    return `/app/teacher/students${s ? `?${s}` : ""}`;
  };

  return (
    <div className="page">
      <PageHead
        title="طلابي"
        sub={courseFilter === "all" ? (SEGS.find((s) => s.key === seg)?.hint ?? "الطلاب المشتركون في كورساتك فقط") : `${SEGS.find((s) => s.key === seg)?.hint ?? ""}, ${myCourses.find((c) => c.id === courseFilter)?.title ?? ""}`}
      />
      <div className="filter-panel">
        {myCourses.length > 1 ? (
          <div className="fp-group">
            <span className="fp-lbl">الكورس</span>
            <div className="chips chips-wrap fp-row">
              <Link href={qs({ course: "all" })} className={`chip ${courseFilter === "all" ? "active" : ""}`}>
                كل الكورسات <span className="xs">({ar(groupedAll.length)})</span>
              </Link>
              {myCourses.map((c) => (
                <Link key={c.id} href={qs({ course: c.id })} className={`chip ${courseFilter === c.id ? "active" : ""}`}>
                  {c.title} <span className="xs">({ar(rows.filter((r) => r.course_id === c.id).length)})</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        <div className="fp-group">
          <span className="fp-lbl">الطالب</span>
          <div className="chips chips-wrap fp-row">
            {SEGS.map((s) => (
              <Link key={s.key} href={qs({ seg: s.key })} className={`chip ${seg === s.key ? "active" : ""}`}>
                {s.label} <span className="xs">({ar(counts[s.key] ?? 0)})</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="card"><Empty title="لا طلاب في هذا الفلتر" hint="جرّب فلتر تاني أو استنى أول اشتراك مؤكد." icon={<Users size={20} />} /></div>
      ) : (
        <div className="table-wrap">
          <table className="table students-table">
            {courseFilter === "all" ? (
              <>
                <colgroup>
                  <col /><col style={{ width: 140 }} /><col style={{ width: 130 }} />
                  <col style={{ width: 90 }} /><col style={{ width: 90 }} /><col style={{ width: 90 }} /><col style={{ width: 190 }} />
                </colgroup>
                <thead><tr><th>الطالب</th><th>كود الطالب</th><th>الهاتف</th><th>الكورسات</th><th>التقييمات</th><th>المتوسط</th><th>التقدم</th></tr></thead>
                <tbody>
                  {grouped.map((g) => (
                    <tr key={g.id}>
                      <td className="strong"><Link href={`/app/teacher/students/${g.id}`}>{g.full_name}</Link></td>
                      <td><AccountId id={idOf(g)} /></td>
                      <td className="mono small">{g.phone}</td>
                      <td>{ar(g.courses)}</td>
                      <td>{ar(g.attempts)}</td>
                      <td className="strong">{pct(g.avg_score)}</td>
                      <td>
                        <span className="prog-inline">
                          <span className="xs muted">{pct(g.percent)}</span>
                          <Progress value={g.percent} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            ) : (
              <>
                <colgroup>
                  <col /><col style={{ width: 130 }} /><col style={{ width: 120 }} /><col style={{ width: 220 }} />
                  <col style={{ width: 130 }} /><col style={{ width: 80 }} /><col style={{ width: 80 }} /><col style={{ width: 160 }} />
                </colgroup>
                <thead><tr><th>الطالب</th><th>كود الطالب</th><th>الهاتف</th><th>الاشتراك في</th><th>الاشتراك</th><th>التقييمات</th><th>المتوسط</th><th>التقدم</th></tr></thead>
                <tbody>
                  {filtered.map((r) => {
                    const p = courseProgress(r.id, r.course_id);
                    return (
                      <tr key={`${r.id}-${r.course_id}`}>
                        <td className="strong"><Link href={`/app/teacher/students/${r.id}`}>{r.full_name}</Link></td>
                        <td><AccountId id={idOf(r)} /></td>
                        <td className="mono small">{r.phone}</td>
                        <td className="small muted">{r.course_title}</td>
                        <td><StatusBadge value={r.status} /><div className="xs muted">{fmtDate(r.expires_at)}</div></td>
                        <td>{ar(r.attempts)}</td>
                        <td className="strong">{pct(r.avg_score)}</td>
                        <td>
                          <span className="prog-inline">
                            <span className="xs muted">{pct(p.percent)}</span>
                            <Progress value={p.percent} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
