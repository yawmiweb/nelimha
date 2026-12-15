import Link from "next/link";
import { ArrowLeft, Award, BookOpen, CalendarClock, CheckCircle2, ClipboardList, Flame, PlayCircle } from "lucide-react";
import { KPI, PageHead, Progress, StatusBadge, Empty } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { get, all } from "@/lib/db";
import { courseProgress, enrolledCourses, nextUp, pendingTasks, recentResults, studentStats } from "@/lib/student";
import { fmtDateTime, label } from "@/lib/format";

export default async function StudentHome() {
  const user = await requireUser("/app/student");
  const profile = get<any>(`SELECT sp.*, g.name_ar AS grade_name, b.name_ar AS branch_name, s.name_ar AS system_name
    FROM student_profiles sp LEFT JOIN grade_levels g ON g.id = sp.grade_level_id
    LEFT JOIN branches b ON b.id = sp.branch_id LEFT JOIN education_systems s ON s.id = sp.education_system_id
    WHERE sp.user_id = ?`, user.id);
  const stats = studentStats(user.id);
  const courses = enrolledCourses(user.id);
  const next = nextUp(user.id);
  const tasks = pendingTasks(user.id).slice(0, 4);
  const results = recentResults(user.id, 3);
  const notifications = all<any>(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 3`, user.id);

  if (profile && profile.status !== "approved") {
    return (
      <div className="page">
        <PageHead title={`أهلًا ${user.full_name.split(" ")[0]}`} sub="حسابك قيد المراجعة" />
        <div className="card card-pad">
          <StatusBadge value={profile.status} />
          <h3 style={{ marginTop: 12 }}>طلبك في قائمة المراجعة</h3>
          <p className="muted small" style={{ marginTop: 6, maxWidth: "60ch" }}>
            نراجع البيانات في أقرب وقت (الهدف التشغيلي ٤٨ ساعة). تقدر تتصفح الكورسات وتشوف صفحة المدرسين الآن،
            والاشتراك يفتح بعد قبول الحساب.
          </p>
          <div className="row gap-8" style={{ marginTop: 14 }}>
            <Link href="/courses" className="btn btn-primary">تصفح الكورسات</Link>
            <Link href="/app/support" className="btn btn-outline">تواصل مع الدعم</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHead
        title={`أهلًا ${user.full_name.split(" ")[0]}`}
        sub={profile?.grade_name ? `${profile.system_name} · ${profile.grade_name}${profile.branch_name ? ` · ${profile.branch_name}` : ""}` : "جاهز لمذاكرة النهارده؟"}
        actions={<Link href="/courses" className="btn btn-outline btn-sm">اكتشف كورسات</Link>}
      />

      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <KPI label="كورساتي" value={stats.courses} icon={<BookOpen size={16} />} />
        <KPI label="متوسط الدرجات" value={`${Math.round(stats.avg)}%`} icon={<Award size={16} />} />
        <KPI label="تقييمات مسلّمة" value={stats.done} icon={<ClipboardList size={16} />} />
        <KPI label="نقاطي" value={stats.points} icon={<Flame size={16} />} hint="نقاط تحفيزية لا تغيّر درجاتك" />
      </div>

      <div className="grid-2">
        <div className="stack gap-16">
          {next ? (
            <div className="card card-pad" style={{ background: "linear-gradient(135deg,#0b6b57,#17a67f)", color: "#fff", border: 0 }}>
              <span className="badge" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }}>أكمل من حيث توقفت</span>
              <h3 style={{ marginTop: 10, color: "#fff" }}>{next.item_title}</h3>
              <p className="small" style={{ opacity: .9, marginTop: 4 }}>{next.course_title} · {next.lecture_title}</p>
              <Link href={`/app/student/items/${next.item_id}`} className="btn btn-lg" style={{ background: "#fff", color: "#0b6b57", marginTop: 14 }}>
                <PlayCircle size={18} /> تابع الآن
              </Link>
            </div>
          ) : (
            <div className="card"><Empty title="لا يوجد محتوى متبقٍ" hint="كل المحاضرات المفتوحة أكملتها. شوف نتائجك أو اكتشف كورس جديد." icon={<CheckCircle2 size={20} />} /></div>
          )}

          <section className="card">
            <div className="card-head"><h3>مهام اليوم</h3><Link href="/app/student/courses" className="small">كل كورساتي</Link></div>
            <div className="card-body stack gap-8">
              {tasks.length === 0 ? <p className="small muted">لا توجد واجبات أو امتحانات مفتوحة الآن.</p> : tasks.map((t) => (
                <Link key={t.id} href={`/app/student/assessments/${t.id}`} className="soft-panel row between gap-8 hoverable">
                  <span className="row gap-8">
                    <span className="badge badge-warn">{label(t.kind)}</span>
                    <span className="small strong">{t.title}</span>
                  </span>
                  <span className="xs muted">{t.course_title}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>كورساتي</h3><Link href="/app/student/courses" className="small">الكل</Link></div>
            <div className="card-body stack gap-12">
              {courses.length === 0 ? <p className="small muted">لم تشترك في كورس بعد. <Link href="/courses" style={{ color: "var(--primary)" }}>اكتشف الكورسات</Link></p> : courses.map((c) => {
                const p = courseProgress(user.id, c.id);
                return (
                  <Link key={c.id} href={`/app/student/courses/${c.id}`} className="stack gap-6">
                    <div className="row between gap-8">
                      <span className="small strong">{c.title}</span>
                      <span className="xs muted">{p.percent}%</span>
                    </div>
                    <Progress value={p.percent} />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        <div className="stack gap-16">
          <section className="card">
            <div className="card-head"><h3>آخر النتائج</h3><Link href="/app/student/results" className="small">كل النتائج</Link></div>
            <div className="card-body stack gap-8">
              {results.length === 0 ? <p className="small muted">لا توجد نتائج بعد. حل أول واجب وشوف تصحيحك فورًا.</p> : results.map((r) => (
                <Link key={r.id} href={`/app/student/results/${r.id}`} className="soft-panel row between gap-8 hoverable">
                  <span>
                    <div className="small strong">{r.title}</div>
                    <div className="xs muted">{fmtDateTime(r.submitted_at)}</div>
                  </span>
                  <span className="badge badge-success">{Math.round(r.score)} / {Math.round(r.max_score)}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>إشعارات</h3><Link href="/app/notifications" className="small">الكل</Link></div>
            <div className="card-body stack gap-8">
              {notifications.length === 0 ? <p className="small muted">لا إشعارات.</p> : notifications.map((n) => (
                <div key={n.id} className="stack gap-2">
                  <div className="small strong">{n.title}</div>
                  <div className="xs muted">{n.body}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="card card-pad" style={{ background: "var(--accent-soft)", border: 0 }}>
            <div className="row gap-8"><CalendarClock size={18} /><span className="strong small">نصيحة اليوم</span></div>
            <p className="small" style={{ marginTop: 6 }}>راجع دفتر الأخطاء قبل أي امتحان: بيجمع كل سؤال أخطأت فيه ويعرضه لك من جديد.</p>
            <Link href="/app/student/mistakes" className="btn btn-sm btn-outline" style={{ marginTop: 10 }}>افتح دفتر الأخطاء <ArrowLeft size={14} /></Link>
          </section>
        </div>
      </div>
    </div>
  );
}
