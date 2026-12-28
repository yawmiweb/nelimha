import Link from "next/link";
import { Alert, DateText, Empty, PageHead, Pct, Progress, StatusBadge } from "@/components/ui";
import { StatTile } from "@/components/StatTile";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { courseProgress, enrolledCourses, sharesProgress, studentStats } from "@/lib/student";
import { childrenOf } from "@/lib/parent-links";
import { agree, countPhrase, fmtDateTime, degreeText } from "@/lib/format";
import { BookOpen, ClipboardList, Flame, Percent, Users } from "@/components/icons";

export default async function ParentHome() {
  const user = await requireRoles(["parent"], "/app/parent");
  // الوصول بيتفتح بس لرابط فيه موافقة مسجّلة. الروابط القديمة اللي مفيهاش
  // سجل موافقة بتظهر كارت «محتاج تأكيد» بدل ما تمنح وصول بالسكوت.
  const { all: links, granted: active, unconfirmed } = childrenOf(user.id);
  return (
    <div className="page">
      <PageHead title="متابعة الأبناء" sub="نتائج أبنائك وتقدّمهم في الكورسات في مكان واحد" actions={<Link href="/app/parent/link" className="btn btn-primary btn-sm">ربط طالب</Link>} />
      {unconfirmed.length > 0 ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">
            فيه {countPhrase(unconfirmed.length, "link")} مربوط بحسابك من غير سجل موافقة من الطالب، فمش بيمنحك وصول لحد ما يتأكد تاني. افتح «ربط طالب» وابعت الطلب من جديد.
          </Alert>
        </div>
      ) : null}
      {links.some((l) => l.status === "pending") ? (
        <div className="card card-pad row between wrap gap-12" style={{ marginBottom: 14, alignItems: "center" }}>
          <span className="small">فيه {countPhrase(links.filter((l) => l.status === "pending").length, "link")} بانتظار التأكيد من الطالب.</span>
          <Link href="/app/parent/link" className="btn btn-outline btn-sm">راجع الطلب</Link>
        </div>
      ) : null}
      {active.length === 0 ? (
        <div className="card"><Empty title="لا أبناء مرتبطون" hint="اربط حساب ابنك برقم هاتفه لمتابعة نتائجه." icon={<Users size={22} />} action={<Link href="/app/parent/link" className="btn btn-primary btn-sm">ربط طالب</Link>} /></div>
      ) : (
        <div className="stack gap-16">
          {active.map((l) => {
            const share = sharesProgress(l.student_user_id);
            const stats = studentStats(l.student_user_id);
            const courses = enrolledCourses(l.student_user_id);
            const results = all<any>(
              `SELECT at.*, a.title FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
               WHERE at.student_user_id = ? AND at.status <> 'in_progress' ORDER BY at.submitted_at DESC LIMIT 3`, l.student_user_id
            );
            const late = all<any>(
              `SELECT a.id, a.title FROM assessments a JOIN enrollments e ON e.course_id = a.course_id AND e.student_user_id = ?
               WHERE a.status = 'published' AND NOT EXISTS (SELECT 1 FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?)`,
              l.student_user_id, l.student_user_id
            );
            return (
              <section key={l.id} className="card">
                <div className="card-head">
                  <div className="row gap-8">
                    <span className="avatar">{l.full_name.slice(0, 2)}</span>
                    <div>
                      <div className="strong">{l.full_name}</div>
                      <div className="xs muted">{l.phone}</div>
                    </div>
                  </div>
                  <Link href={`/app/parent/children/${l.student_user_id}`} className="btn btn-outline btn-sm">التفاصيل</Link>
                </div>
                <div className="card-body">
                  {!share ? (
                    <div className="alert alert-warn" style={{ margin: 0 }}>
                      {l.full_name} قافل مشاركة تقدّمه من إعدادات الخصوصية، فالأرقام والنتائج مش ظاهرة هنا.
                    </div>
                  ) : null}
                  {share ? (
                  <>
                  <div className="grid-kpi kpi-compact" style={{ marginBottom: 12 }}>
                    <StatTile href={`/app/parent/children/${l.student_user_id}`} label="متوسط الدرجات" value={<Pct value={stats.avg} />} icon={<Percent size={18} />} compact />
                    <StatTile href={`/app/parent/children/${l.student_user_id}`} label={agree(stats.done, { one: "تقييم مسلّم", two: "تقييمان مسلّمان", few: "تقييمات مسلّمة", many: "تقييمًا مسلّمًا" })} value={stats.done} icon={<ClipboardList size={18} />} compact />
                    <StatTile href={`/app/parent/children/${l.student_user_id}`} label={agree(stats.courses, { one: "كورس", two: "كورسان", few: "كورسات", many: "كورسًا" })} value={stats.courses} icon={<BookOpen size={18} />} compact />
                    <StatTile label={agree(stats.points, { one: "نقطة", two: "نقطتان", few: "نقاط", many: "نقطة" })} value={stats.points} icon={<Flame size={18} />} compact />
                  </div>
                  <div className={results.length === 0 ? "stack gap-8" : "grid-2"}>
                    {results.length === 0 ? null : (
                    <div className="stack gap-8">
                      <div className="small strong">آخر النتائج</div>
                      {results.map((r) => (
                        <Link key={r.id} href={`/app/parent/results/${r.id}`} className="soft-panel row between gap-8 hoverable">
                          <span className="small">{r.title}</span>
                          <span className="row gap-8"><DateText className="xs muted" value={r.submitted_at} /><span className="badge badge-success">{degreeText(r.score, r.max_score, false)}</span></span>
                        </Link>
                      ))}
                    </div>
                    )}
                    <div className="stack gap-8">
                      <div className="small strong">تقدم الكورسات</div>
                      {courses.length === 0 ? <Empty icon={<BookOpen size={22} />} title="مفيش كورسات لسه" hint="أول ما ابنك يشترك في كورس، هيظهر هنا بمتابعته." /> : courses.map((c) => {
                        const p = courseProgress(l.student_user_id, c.id);
                        return (
                          <div key={c.id} className="stack gap-4">
                            <div className="row between small"><span>{c.title}</span><span className="xs muted"><Pct value={p.percent} /></span></div>
                            <Progress value={p.percent} />
                          </div>
                        );
                      })}
                      {late.length > 0 ? <div className="alert alert-warn" style={{ marginTop: 6 }}>لم يُسلَّم: {late.map((x) => x.title).join(" · ")}</div> : null}
                      {results.length === 0 ? <p className="xs muted" style={{ marginTop: 2 }}>آخر النتائج: لا نتائج بعد.</p> : null}
                    </div>
                  </div>
                  </>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
