import Link from "next/link";
import { BookOpen, ClipboardCheck, Users, Wallet, TrendingUp, UserX, Clock, BadgeDollarSign } from "@/components/icons";
import { PageHead, StatusBadge, Empty } from "@/components/ui";
import { PlatformCover } from "@/components/PlatformCover";
import { StatTile } from "@/components/StatTile";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { agree, ar, count, countN, fmtDateTime, fmtRelative, money, pct } from "@/lib/format";

export default async function TeacherHome() {
  const user = await requireTeacherArea("/app/teacher", ["teacher", "teacher_team", "admin", "academy"]);
  const profile = get<any>(`SELECT * FROM teacher_profiles WHERE user_id = ?`, user.id);
  const courses = all<any>(`SELECT * FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const courseIds = courses.map((c) => c.id);
  const students = courseIds.length
    ? get<any>(`SELECT COUNT(DISTINCT student_user_id) c FROM enrollments WHERE course_id IN (${courseIds.map(() => "?").join(",")}) AND status='active'`, ...courseIds)?.c ?? 0
    : 0;
  const pendingOrders = courseIds.length
    ? all<any>(`SELECT o.*, u.full_name, c.title FROM subscription_orders o JOIN users u ON u.id = o.student_user_id JOIN courses c ON c.id = o.course_id
        WHERE o.course_id IN (${courseIds.map(() => "?").join(",")}) AND o.status IN ('proof_uploaded','under_review') ORDER BY o.created_at DESC`, ...courseIds)
    : [];
  const attempts = courseIds.length
    ? all<any>(`SELECT at.*, a.title, u.full_name FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
        JOIN users u ON u.id = at.student_user_id WHERE a.course_id IN (${courseIds.map(() => "?").join(",")}) AND at.status <> 'in_progress'
        ORDER BY at.submitted_at DESC LIMIT 8`, ...courseIds)
    : [];
  const revenue = courseIds.length
    ? get<any>(`SELECT COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE course_id IN (${courseIds.map(() => "?").join(",")}) AND status='confirmed'`, ...courseIds)?.s ?? 0
    : 0;

  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const twoWeeksAgo = new Date(Date.now() - 14 * 864e5).toISOString();
  const newStudents7 = courseIds.length
    ? get<any>(`SELECT COUNT(*) c FROM enrollments WHERE course_id IN (${courseIds.map(() => "?").join(",")}) AND created_at >= ?`, ...courseIds, weekAgo)?.c ?? 0
    : 0;
  const newStudentsPrev = courseIds.length
    ? get<any>(`SELECT COUNT(*) c FROM enrollments WHERE course_id IN (${courseIds.map(() => "?").join(",")}) AND created_at >= ? AND created_at < ?`, ...courseIds, twoWeeksAgo, weekAgo)?.c ?? 0
    : 0;
  const revenue7 = courseIds.length
    ? get<any>(`SELECT COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE course_id IN (${courseIds.map(() => "?").join(",")}) AND status='confirmed' AND updated_at >= ?`, ...courseIds, weekAgo)?.s ?? 0
    : 0;
  const revenuePrev = courseIds.length
    ? get<any>(`SELECT COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE course_id IN (${courseIds.map(() => "?").join(",")}) AND status='confirmed' AND updated_at >= ? AND updated_at < ?`, ...courseIds, twoWeeksAgo, weekAgo)?.s ?? 0
    : 0;
  const trendOf = (now: number, prev: number, unit = "") => {
    if (now === prev) return { dir: "flat" as const, text: "ثابت آخر 7 أيام" };
    if (now === 0) return { dir: "flat" as const, text: "مفيش حركة آخر 7 أيام" };
    const diff = prev ? Math.round(((now - prev) / prev) * 100) : 100;
    return { dir: now > prev ? ("up" as const) : ("down" as const), text: `${diff > 0 ? "+" : ""}${pct(diff)} آخر 7 أيام${unit}` };
  };

  const allStudents = courseIds.length
    ? all<any>(`SELECT e.student_user_id, e.status AS enroll_status, e.course_id,
          (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
            WHERE a.course_id = e.course_id AND at.student_user_id = e.student_user_id AND at.status <> 'in_progress') AS attempts,
          (SELECT COALESCE(AVG(at.score * 100.0 / NULLIF(at.max_score,0)),0) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
            WHERE a.course_id = e.course_id AND at.student_user_id = e.student_user_id AND at.status <> 'in_progress') AS avg_score,
          (SELECT COUNT(*) FROM content_completions cc WHERE cc.user_id = e.student_user_id) AS completions,
          (SELECT COUNT(*) FROM subscription_orders o WHERE o.course_id = e.course_id AND o.student_user_id = e.student_user_id AND o.status = 'confirmed') AS paid
        FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE c.teacher_user_id = ?`, user.id)
    : [];
  const segCounts = {
    top: allStudents.filter((r) => r.avg_score >= 65).length,
    behind: allStudents.filter((r) => r.attempts > 0 && r.avg_score < 60).length,
    never: allStudents.filter((r) => r.completions === 0).length,
    unpaid: allStudents.filter((r) => r.paid === 0).length,
  };

  const published = courses.filter((c) => c.status === "published").length;
  const segs = [
    { href: "/app/teacher/students?seg=top", label: "الأوائل", hint: "متوسط عالي، من 65 وفوق", count: segCounts.top, icon: <TrendingUp size={16} /> },
    { href: "/app/teacher/students?seg=behind", label: "متأخرون", hint: "متوسط أقل من 60", count: segCounts.behind, icon: <Clock size={16} /> },
    { href: "/app/teacher/students?seg=never", label: "لم يدخلوا", hint: "مشترك ولم يفتح أي محتوى", count: segCounts.never, icon: <UserX size={16} /> },
    { href: "/app/teacher/students?seg=unpaid", label: "غير مدفوعين", hint: "اشتراك غير مؤكد", count: segCounts.unpaid, icon: <BadgeDollarSign size={16} /> },
  ];

  return (
    <div className="page stack gap-16">
      <PlatformCover
        variant="teacher"
        {...(profile?.status === "approved"
          ? {}
          : { line: "معاينة لصفحتك بس، محدش شايفها غيرك لحد ما يتم الاعتماد", cta: "اعرض المعاينة" })}
      />
      <PageHead
        title={`أهلًا ${profile?.display_name ?? user.full_name}`}
        sub={profile?.status === "approved" ? "حسابك معتمد، وتقدر تنشر كورساتك" : "حسابك لسه مش معتمد، ومش هتقدر تنشر كورسات"}
        actions={<div className="page-tabs"><span className="ptab active">لوحة التحكم</span><Link href="/app/teacher/stats" className="ptab">الإحصائيات</Link><Link href="/app/teacher/courses" className="ptab">إدارة الكورسات</Link></div>}
      />
      {profile && profile.status !== "approved" ? (
        <div className="alert alert-warn" style={{ display: "grid", gap: 8 }}>
          <span>
            حالة الاعتماد: {profile.status === "pending" ? "قيد المراجعة" : profile.status === "needs_info" ? "يحتاج استكمال" : profile.status}
            {profile.decision_note ? `, ${profile.decision_note}` : ""}. المراجعة بتتم عادةً خلال 48 ساعة، وتقدر تجهز الكورسات كمسودة، والنشر بعد الاعتماد.
          </span>
          <Link href="/review/pending" className="btn btn-outline btn-sm" style={{ justifySelf: "start" }}>تفاصيل الطلب</Link>
        </div>
      ) : null}

      <div className="grid-kpi">
        <StatTile href="/app/teacher/courses" label="كورساتي" value={courses.length} icon={<BookOpen size={17} />} hint={`${count(published, { one: "كورس منشور", two: "كورسان منشوران", few: "كورسات منشورة", many: "كورسًا منشورًا", unitOne: "كورس واحد منشور" })}${courses.length - published ? ` · ${count(courses.length - published, { one: "مسودة", two: "مسودتان", few: "مسودات", many: "مسودة", unitOne: "مسودة واحدة" })}` : ""}`} />
        <StatTile href="/app/teacher/students?seg=all" label={agree(students, { one: "طالب مشترك", two: "طالبان مشتركان", few: "طلاب مشتركون", many: "طالبًا مشتركًا" })} value={students} icon={<Users size={17} />} hint={courses.length === 2 ? "على كورسين" : `على ${countN(courses.length, "course")}`} />
        <StatTile href="/app/teacher/orders" label={agree(pendingOrders.length, { one: "طلب يحتاج مراجعة", two: "طلبان يحتاجان مراجعة", few: "طلبات تحتاج مراجعة", many: "طلبًا يحتاج مراجعة" })} value={pendingOrders.length} icon={<Wallet size={17} />} hint="اشتراكات بانتظار التأكيد" />
        <StatTile href="/app/teacher/orders?status=confirmed" label="إجمالي المؤكد" value={money(revenue)} icon={<ClipboardCheck size={17} />} hint={`${money(revenue7)} في آخر 7 أيام`} />
      </div>

      <div className="grid-2">
        <div className="stack gap-16">
        <section className="card">
          <div className="card-head">
            <h3 className="row gap-8" style={{ alignItems: "center" }}><Users size={16} color="var(--accent)" />شرائح الطلاب</h3>
            <Link href="/app/teacher/students" className="small">كل الطلاب</Link>
          </div>
          <div className="card-body">
            {segs.map((s) => (
              <Link key={s.href} href={s.href} className="seg-row">
                <span className="seg-count">{ar(s.count)}</span>
                <span className="seg-txt">
                  <span className="seg-label">{s.label}</span>
                  <span className="seg-hint">{s.hint}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
        </div>

        <div className="stack gap-16">
        <section className="card">
          <div className="card-head">
            <h3 className="row gap-8" style={{ alignItems: "center" }}><Wallet size={16} color="var(--accent)" />طلبات اشتراك تحتاج مراجعة</h3>
            <Link href="/app/teacher/orders" className="small">الكل</Link>
          </div>
          <div className="card-body">
            {pendingOrders.length === 0 ? <Empty title="لا طلبات معلقة" hint="كل طلبات الكتب اتنفذت، مفيش حاجة مستنية منك." /> : pendingOrders.map((o) => (
              <Link key={o.id} href="/app/teacher/orders" className="sub-row">
                <span className="sub-main">
                  <span className="sub-name">{o.full_name}</span>
                  <span className="sub-title">{o.title}</span>
                </span>
                <span className="sub-side">
                  <StatusBadge value={o.status} />
                  <span className="sub-date">{o.reference} · {fmtRelative(o.created_at)}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
          <h3 className="row gap-8" style={{ alignItems: "center" }}><ClipboardCheck size={16} color="var(--accent)" />آخر التسليمات</h3>
          <Link href="/app/teacher/students" className="small">الطلاب</Link>
        </div>
        <div className="card-body">
          {attempts.length === 0 ? <Empty title="لا تسليمات بعد" hint="أول ما طالب يسلّم واجب أو امتحان، التسليم هيتحط هنا للتصحيح." /> : attempts.map((a) => (
            <div key={a.id} className="sub-row">
              <span className="sub-main">
                <span className="sub-name">{a.full_name}</span>
                <span className="sub-title">{a.title}</span>
              </span>
              <span className="sub-side">
                <span className="badge badge-success">{ar(Math.round(a.score ?? 0))} من {ar(Math.round(a.max_score ?? 0))}</span>
                <span className="sub-date">{fmtDateTime(a.submitted_at)}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
        </div>
      </div>
    </div>
  );
}
