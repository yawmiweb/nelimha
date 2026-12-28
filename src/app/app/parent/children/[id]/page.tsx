import Link from "next/link";
import { notFound } from "next/navigation";
import { DateText, PageHead, Pct, Price, Progress, StatusBadge, Empty } from "@/components/ui";
import { StatTile } from "@/components/StatTile";
import { requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { courseProgress, enrolledCourses, sharesProgress, studentStats } from "@/lib/student";
import { parentCanSee } from "@/lib/parent-links";
import { parentDues } from "@/lib/parent-dues";
import { agree, fmtDateTime, label, plainGrade } from "@/lib/format";
import { BookOpen, ClipboardList, Percent, ShieldCheck, ListChecks } from "@/components/icons";
import { ar, degreeText } from "@/lib/format";

export default async function ChildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRoles(["parent"], `/app/parent/children/${id}`);
  // رابط من غير سجل موافقة مابيفتحش الملف ده.
  if (!parentCanSee(user.id, id)) notFound();
  const child = get<any>(`SELECT u.full_name, u.phone, sp.status, g.name_ar AS grade_name, s.name_ar AS system_name FROM users u
    LEFT JOIN student_profiles sp ON sp.user_id = u.id LEFT JOIN grade_levels g ON g.id = sp.grade_level_id
    LEFT JOIN education_systems s ON s.id = sp.education_system_id WHERE u.id = ?`, id);
  // «تقدّمي يتشارك مع ولي أمري»، لو الطالب قافلها، الصفحة بتقول كده بدل ما تعرض الأرقام.
  const shareProgress = sharesProgress(id);
  // المستحقات مالهاش علاقة بمشاركة التقدّم: دي فلوس، وولي الأمر لازم يشوفها.
  const dues = parentDues(user.id).filter((d) => d.childId === id);
  const stats = studentStats(id);
  const courses = enrolledCourses(id);
  const results = all<any>(
    `SELECT at.*, a.title, a.kind, c.title AS course_title FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
     JOIN courses c ON c.id = a.course_id WHERE at.student_user_id = ? AND at.status <> 'in_progress' ORDER BY at.submitted_at DESC`, id
  );

  return (
    <div className="page">
      <PageHead title={child?.full_name ?? "الطالب"} sub={`${child?.system_name ?? ""} · ${plainGrade(child?.grade_name)}`} actions={<Link href="/app/parent" className="btn btn-outline btn-sm">رجوع</Link>} />
      {!shareProgress ? (
        <div className="card card-pad stack gap-8">
          <h3 style={{ margin: 0 }}>الطالب قافل مشاركة تقدّمه</h3>
          <p className="small muted" style={{ margin: 0 }}>
            {child?.full_name ?? "الطالب"} اختار في إعداداته إن تقدّمه ما يتشاركش مع ولي الأمر، فالأرقام والنتائج مش ظاهرة هنا.
            لو محتاج تشوفها، اتفق معاه يفعّل الخيار من «الإعدادات والخصوصية» في حسابه.
          </p>
        </div>
      ) : null}
      {shareProgress ? (
      <>
      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <StatTile label="متوسط الدرجات" value={<Pct value={stats.avg} />} icon={<Percent size={18} />} hint="متوسط كل التقييمات المسلّمة" />
        <StatTile label={agree(stats.done, { one: "تقييم مسلّم", two: "تقييمان مسلّمان", few: "تقييمات مسلّمة", many: "تقييمًا مسلّمًا" })} value={stats.done} icon={<ClipboardList size={18} />} hint="محاولات مصححة" />
        <StatTile label={agree(courses.length, { one: "كورس مشترك فيه", two: "كورسان مشترك فيهما", few: "كورسات مشترك فيها", many: "كورسًا مشترك فيه" })} value={courses.length} icon={<BookOpen size={18} />} hint="كل الكورسات النشطة" />
        <StatTile label="حالة الحساب" value={<StatusBadge value={child?.status} />} icon={<ShieldCheck size={18} />} hint="حالة حساب الطالب" />
      </div>
      {dues.length ? (
        <section className="card" style={{ marginBottom: 16 }}>
          <div className="card-head"><h3>مستحقات عليه</h3><span className="small muted">{dues.length} اشتراك</span></div>
          <div className="card-body stack gap-10">
            {dues.map((d) => (
              <div key={d.orderId} className="soft-panel row between wrap gap-8">
                <div>
                  <div className="small strong">{d.courseTitle}</div>
                  <div className="xs muted">{d.gives}</div>
                </div>
                <div className="row gap-8" style={{ alignItems: "center" }}>
                  <Price cents={d.amountCents} />
                  <Link href={`/app/parent/dues/${d.orderId}`} className="btn btn-primary btn-sm">ادفع</Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>النتائج</h3></div>
          <div className="card-body stack gap-8">
            {results.length === 0 ? <Empty icon={<ListChecks size={22} />} title="مفيش نتائج لسه" hint="أول امتحان ابنك يسلّمه، درجته وتحليل إجاباته هيبانوا هنا." /> : results.map((r) => (
              <Link key={r.id} href={`/app/parent/results/${r.id}`} className="soft-panel row between gap-8 hoverable">
                <span>
                  <div className="small strong">{r.title}</div>
                  <div className="xs muted">{r.course_title} · <DateText value={r.submitted_at} /></div>
                </span>
                <span className="row gap-6"><span className="badge">{label(r.kind)}</span><span className="badge badge-success">{degreeText(r.score, r.max_score, false)}</span></span>
              </Link>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h3>التقدم في الكورسات</h3></div>
          <div className="card-body stack gap-12">
            {courses.length === 0 ? <Empty icon={<BookOpen size={22} />} title="مفيش كورسات لسه" hint="الكورسات اللي ابنك مشترك فيها بتظهر هنا مع نسبة تقدمه." /> : courses.map((c) => {
              const p = courseProgress(id, c.id);
              return (
                <div key={c.id} className="stack gap-4">
                  <div className="row between small"><span>{c.title}</span><span className="xs muted"><span>{ar(p.completed)} من {ar(p.total)}</span></span></div>
                  <Progress value={p.percent} />
                </div>
              );
            })}
          </div>
        </section>
      </div>
      </>
      ) : null}
    </div>
  );
}
