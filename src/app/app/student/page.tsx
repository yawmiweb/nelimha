import Link from "next/link";
import { Award, Bell, BookOpen, CheckCircle2, ClipboardList, Flame, PlayCircle, Sparkles, Timer } from "@/components/icons";
import { Empty, PageHead, Progress, StatusBadge, Pct } from "@/components/ui";
import { CourseCoverBox, CourseArt, courseArt } from "@/components/CourseCard";
import { StatTile } from "@/components/StatTile";
import { requireRoles } from "@/lib/access";
import { SubmitButton } from "@/components/SubmitButton";
import { respondParentLinkAction } from "./actions";
import { get, all } from "@/lib/db";
import { courseProgress, enrolledCourses, nextUp, pendingTasks, recentResults, studentStats } from "@/lib/student";
import { agree, ar, fmtDateTime, label, stripKindPrefix, money, pct, plainGrade, degreeText, latinDigits } from "@/lib/format";
import { StoryStrip } from "@/components/StoryStrip";
import { activeStoriesForStudent } from "@/lib/stories";

export default async function StudentHome() {
  const user = await requireRoles(["student"], "/app/student");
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
  // ستوري المدرسين النشط (24 ساعة)، بيتعرض فوق الرئيسية زي الستوري المعروف.
  const stories = activeStoriesForStudent(user.id);
  // الاستكشاف: كورسات منشورة الطالب مش مشترك فيها، قسم منفصل تمامًا عن كورساته.
  const discover = all<any>(
    `SELECT c.*, tp.display_name AS teacher_display
       FROM courses c LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
      WHERE c.status = 'published'
        AND c.id NOT IN (SELECT course_id FROM enrollments WHERE student_user_id = ? AND status = 'active')
      ORDER BY c.created_at DESC LIMIT 3`, user.id
  );
  // طلبات ربط ولي الأمر المستنية تأكيد الطالب نفسه
  const parentRequests = all<any>(
    `SELECT l.id, l.created_at, u.full_name, u.phone FROM parent_student_links l JOIN users u ON u.id = l.parent_user_id
     WHERE l.student_user_id = ? AND l.requested_by = 'parent'
       AND (l.status = 'pending' OR (l.status = 'active' AND l.decided_at IS NULL))
     ORDER BY l.created_at DESC`, user.id
  );
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const done7 = get<any>(`SELECT COUNT(*) c FROM assessment_attempts WHERE student_user_id = ? AND status <> 'in_progress' AND submitted_at >= ?`, user.id, weekAgo)?.c ?? 0;
  const donePrev = get<any>(`SELECT COUNT(*) c FROM assessment_attempts WHERE student_user_id = ? AND status <> 'in_progress' AND submitted_at >= ? AND submitted_at < ?`, user.id, new Date(Date.now() - 14 * 864e5).toISOString(), weekAgo)?.c ?? 0;

  if (profile && profile.status !== "approved") {
    return (
      <div className="page">
        <PageHead title={`أهلًا ${user.full_name.split(" ")[0]}`} sub="حسابك قيد المراجعة" />
        <div className="card card-pad">
          <StatusBadge value={profile.status} />
          <h3 style={{ marginTop: 12 }}>طلبك في قائمة المراجعة</h3>
          <p className="muted small" style={{ marginTop: 6, maxWidth: "60ch" }}>
            نراجع البيانات في أقرب وقت (الهدف التشغيلي 48 ساعة). تقدر تتصفح الكورسات وتشوف صفحة المدرسين الآن،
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
    <div className="page stack gap-16">
      <PageHead
        title={`أهلًا ${user.full_name.split(" ")[0]}`}
        sub={`${profile?.grade_name ? `${profile.system_name} · ${plainGrade(profile.grade_name)}${profile.branch_name ? ` · ${profile.branch_name}` : ""}\n` : ""}جاهز لمذاكرة النهارده؟`}
      />

      <StoryStrip stories={stories} />

      {parentRequests.length > 0 ? (
        <section className="card">
          <div className="card-head"><h3>طلبات ربط ولي أمر</h3><span className="badge">{ar(parentRequests.length)}</span></div>
          <div className="card-body stack gap-8">
            <p className="small muted" style={{ margin: 0 }}>ولي الأمر بيشوف درجاتك وتقدمك بس لما انت تأكد الطلب من حسابك.</p>
            {parentRequests.map((r) => (
              <div key={r.id} className="soft-panel row between gap-8" style={{ flexWrap: "wrap" }}>
                <span style={{ minWidth: 0 }}>
                  <div className="small strong">{r.full_name}</div>
                  <div className="xs muted mono">{r.phone} · {fmtDateTime(r.created_at)}</div>
                </span>
                <span className="row gap-6" style={{ flexWrap: "wrap", marginInlineStart: "auto" }}>
                  <form action={respondParentLinkAction}><input type="hidden" name="linkId" value={r.id} /><input type="hidden" name="decision" value="accept" /><SubmitButton className="btn btn-primary btn-sm">تأكيد الربط</SubmitButton></form>
                  <form action={respondParentLinkAction}><input type="hidden" name="linkId" value={r.id} /><input type="hidden" name="decision" value="reject" /><SubmitButton className="btn btn-ghost btn-sm">رفض</SubmitButton></form>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid-kpi">
        <StatTile href="/app/student/courses" label="كورساتي" value={ar(stats.courses)} icon={<BookOpen size={17} />} hint="كل الكورسات المشترك فيها" />
        <StatTile href="/app/student/results" label="متوسط الدرجات" value={pct(stats.avg)} icon={<Award size={17} />} hint="متوسط كل التقييمات المسلّمة" />
        <StatTile href="/app/student/results" label={agree(stats.done, { one: "تقييم مسلّم", two: "تقييمان مسلّمان", few: "تقييمات مسلّمة", many: "تقييمًا مسلّمًا" })} value={ar(stats.done)} icon={<ClipboardList size={17} />} hint="اضغط تشوف كل محاولاتك" />
        <StatTile href="/app/student/points" label="نقاطي" value={ar(stats.points)} icon={<Flame size={17} />} hint="نقاط تحفيزية لا تغيّر درجاتك" />
      </div>

      <div className="grid-2">
        <div className="stack gap-16">
      {next ? (
        <div className="lecture-hero">
          <span className="badge" style={{ background: "rgba(255,255,255,.22)", color: "#fff" }}>أكمل من حيث توقفت</span>
          <h2 style={{ marginTop: 10, color: "#fff", fontSize: "1.25rem" }}>{latinDigits(next.item_title)}</h2>
          <p className="small" style={{ opacity: .9, marginTop: 4 }}>{latinDigits(next.course_title)} · {latinDigits(next.lecture_title)}</p>
          <div className="row gap-8 wrap" style={{ marginTop: 16 }}>
            <Link href={`/app/student/items/${next.item_id}`} className="btn btn-lg btn-on-hero">
              <PlayCircle size={18} /> تابع الآن
            </Link>
            <Link href={`/app/student/courses/${next.course_id}`} className="btn btn-lg btn-on-hero-2">تفاصيل الكورس</Link>
          </div>
        </div>
      ) : (
        <div className="card"><Empty title="لا يوجد محتوى متبقٍ" hint="كل المحاضرات المفتوحة أكملتها. شوف نتائجك أو اكتشف كورس جديد." icon={<CheckCircle2 size={20} />} /></div>
      )}

          <section className="card">
            <div className="card-head"><h3>كورساتي المشترك فيها</h3><div className="row gap-8"><Link href="/courses" className="btn btn-outline btn-sm"><Sparkles size={14} /> اكتشف كورسات</Link><Link href="/app/student/courses" className="btn btn-outline btn-sm">كل الكورسات</Link></div></div>
            <div className="card-body grid-2">
              {courses.length === 0 ? (
                <div style={{ gridColumn: "1 / -1" }}>
                  <Empty title="لسه مشترك في كورس" hint="اكتشف كورسات المدرسين وابدأ بأقرب واحد ليك." icon={<BookOpen size={20} />} action={<Link href="/courses" className="btn btn-primary btn-sm">اكتشف كورسات</Link>} />
                </div>
              ) : courses.slice(0, 4).map((c) => {
                const p = courseProgress(user.id, c.id);
                return (
                  <Link key={c.id} href={`/app/student/courses/${c.id}`} className="cover-card">
                    <CourseCoverBox course={c} className="cover" />
                    <div className="cover-body">
                      <h3 style={{ fontSize: ".95rem", lineHeight: 1.5 }}>{latinDigits(c.title)}</h3>
                      <div className="cover-meta"><span>{c.teacher_name}</span></div>
                      <Progress value={p.percent} />
                      <div className="row between"><span className="xs muted"><Pct value={p.percent} /> مكتمل</span><span className="ccard-cta">دخول الكورس</span></div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

        </div>

        <div className="stack gap-16">
          <section className="card">
            <div className="card-head"><h3>مهام اليوم</h3><Link href="/app/student/courses" className="small">كل كورساتي</Link></div>
            <div className="card-body stack gap-8">
              {tasks.length === 0 ? <Empty title="مفيش مهام مفتوحة دلوقتي" hint="لما المدرس ينزّل واجب أو امتحان هتلاقيه هنا." icon={<ClipboardList size={20} />} /> : tasks.map((t) => (
                <Link key={t.id} href={`/app/student/assessments/${t.id}`} className="soft-panel row between gap-8 hoverable">
                  <span className="row gap-8 task-main">
                    <span className="badge badge-warn">{label(t.kind)}</span>
                    <span className="small strong task-title">{latinDigits(stripKindPrefix(t.title, label(t.kind)))}</span>
                  </span>
                  <span className="task-course">{t.course_title}</span>
                </Link>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="card-head"><h3>آخر النتائج</h3><Link href="/app/student/results" className="small">كل النتائج</Link></div>
            <div className="card-body stack gap-8">
              {results.length === 0 ? <Empty title="لسه مفيش نتائج" hint="حل أول واجب وهتشوف تصحيحك هنا فورًا." icon={<Award size={20} />} /> : results.map((r) => (
                <Link key={r.id} href={`/app/student/results/${r.id}`} className="soft-panel row between gap-8 hoverable">
                  <span>
                    <div className="small strong">{latinDigits(r.title)}</div>
                    <div className="xs muted">{fmtDateTime(r.submitted_at)}</div>
                  </span>
                  <span className="badge badge-success">{degreeText(r.score, r.max_score, false)}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>إشعارات</h3><Link href="/app/notifications" className="small">الكل</Link></div>
            <div className="card-body stack gap-8">
              {notifications.length === 0 ? <Empty title="مفيش إشعارات" hint="أي جديد في كورساتك هيوصلك هنا." icon={<Bell size={20} />} /> : notifications.map((n) => (
                <Link key={n.id} href="/app/notifications" className="soft-panel row between gap-8 hoverable">
                  <span>
                    <div className="small strong">{n.title}</div>
                    <div className="xs muted">{n.body}</div>
                  </span>
                  <span className="xs muted" style={{ flex: "0 0 auto" }}>{fmtDateTime(n.created_at)}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card card-pad" style={{ background: "var(--accent-soft)", border: 0 }}>
            <div className="row gap-8"><Timer size={18} /><span className="strong small">نصيحة اليوم</span></div>
            <p className="small" style={{ marginTop: 6 }}>راجع دفتر الأخطاء قبل أي امتحان: بيجمع كل سؤال أخطأت فيه ويعرضه لك من جديد.</p>
            <Link href="/app/student/mistakes" className="btn btn-sm btn-outline" style={{ marginTop: 10 }}>افتح دفتر الأخطاء</Link>
          </section>
        </div>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="card-head">
          <h3>اكتشف كورسات ومدرسين تانيين</h3>
          <div className="row gap-8">
            <Link href="/courses" className="btn btn-outline btn-sm">كل الكورسات</Link>
            <Link href="/teachers" className="btn btn-outline btn-sm">المدرسين</Link>
          </div>
        </div>
        <div className="card-body stack gap-8">
          <p className="small muted">ده حاجة برّه كورساتك، كورسات تانية تقدر تشترك فيها لو حبيت.</p>
          {discover.length === 0 ? (
            <Empty title="مفيش كورسات جديدة دلوقتي" hint="أول ما ينزل كورس جديد هتلاقيه هنا." icon={<Sparkles size={20} />} />
          ) : (
            <div className="grid-3">
              {discover.map((c) => (
                <Link key={c.id} href={`/courses/${c.id}`} className="cover-card">
                  <CourseCoverBox course={c} className="cover" />
                  <div className="cover-body">
                    <h3 style={{ fontSize: ".9rem", lineHeight: 1.5 }}>{latinDigits(c.title)}</h3>
                    <div className="cover-meta"><span>{c.teacher_display ?? "مدرس"}</span></div>
                    <span className="st-go" style={{ marginTop: 0 }}>اعرف أكتر</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
