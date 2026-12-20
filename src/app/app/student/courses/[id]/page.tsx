import Link from "next/link";
import { releaseAtFor, isReleased } from "@/lib/release";
import { whenLabel } from "@/lib/when";
import { notFound, redirect } from "next/navigation";
import { BookOpen, ChevronDown, ChevronLeft, GraduationCap, Lock } from "@/components/icons";
import { VerifiedName } from "@/components/VerifiedName";
import { RatingChip } from "@/components/RatingChip";
import { CourseCoverBox, CourseArt, courseArt } from "@/components/CourseCard";
import { Breadcrumb } from "@/components/Breadcrumb";
import { NodeRows } from "@/components/NodeRows";
import { LectureDesc } from "@/components/LectureDesc";
import { lectureTree, lectureLockReason } from "@/lib/nodes";
import { PageHead, Progress, StatusBadge, pl, Alert } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { createTicketAction, rateCourseAction } from "@/app/app/student/actions";
import { fmtRelative, num, pct, gradeBadge } from "@/lib/format";
import { canAccessCourseContent, coursePermissions, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, courseTree, evaluateRule, getRule } from "@/lib/content";
import { courseProgress } from "@/lib/student";
import { nodesAsUnits } from "@/lib/nodeView";
import { all, get } from "@/lib/db";
import { canRateCourse, myRating, ratingSummary } from "@/lib/profile-extras";
import { Columns2, Star } from "@/components/icons";

const _UNUSED_GROUP_LABELS: Record<string, string> = {
  explain: "الشرح",
  practice: "التطبيق التفاعلي",
  submit: "تسليم الواجب",
  exam: "الامتحان",
};
const GROUP_ORDER = ["explain", "practice", "submit", "exam"];

export default async function CoursePlayer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; rateError?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/courses/${id}`);
  const course = getCourseRow(id);
  if (!course) notFound();
  const perms = coursePermissions(user, course);
  if (perms.canManage) redirect(`/app/teacher/courses/${id}`);
  // آخر طلب اشتراك للطالب في الكورس ده: صفحة الطلب فيها رقم الطلب وبيانات التحويل،
  // فلازم يبقى ليها طريق من هنا مش بالكتابة في شريط العنوان.
  const lastOrder = get<{ id: string }>(
    `SELECT id FROM subscription_orders WHERE student_user_id = ? AND course_id = ? ORDER BY created_at DESC LIMIT 1`,
    user.id, id
  );
  if (!canAccessCourseContent(user, course)) redirect(`/app/student/subscribe/${id}`);

  // مصدر الشجرة بقى content_nodes، ومعاه fallback للشجرة القديمة لأي كورس لسه ماترحّلش.
  const legacyTree = courseTree(course.id);
  const nodeUnits = nodesAsUnits(course.id);
  const tree = nodeUnits.length ? nodeUnits : legacyTree;
  const ctx = buildAccessContext(user.id, course.id);
  const progress = courseProgress(user.id, course.id);
  const support = get<any>(`SELECT * FROM course_support_settings WHERE course_id = ?`, course.id);
  const supportOpen = support ? support.is_enabled === 1 : false;
  const myTickets = all<any>(
    `SELECT * FROM support_tickets WHERE scope = 'course' AND scope_id = ? AND requester_user_id = ? ORDER BY updated_at DESC`,
    course.id, user.id
  );
  const teacher = get<any>(
    `SELECT u.full_name, tp.display_name, tp.is_verified, tp.avatar_svg FROM users u LEFT JOIN teacher_profiles tp ON tp.user_id = u.id WHERE u.id = ?`,
    course.teacher_user_id
  );
  const teacherName = teacher?.display_name ?? teacher?.full_name ?? "مدرس";
  const teacherInitials = String(teacherName).replace(/^أ\.\s*/, "").split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("");
  const meta = get<any>(
    `SELECT g.name_ar AS grade_name, s.name_ar AS subject_name
     FROM courses c LEFT JOIN grade_levels g ON g.id = c.grade_level_id LEFT JOIN subjects s ON s.id = c.subject_id
     WHERE c.id = ?`, course.id
  );
  // الغلاف بياخد نفس اللون والنقشة اللي في كارت الكتالوج: نفس البذرة ونفس لوحة اللون.
  const art = courseArt({ ...course, subject_name: meta?.subject_name });
  const rateOpen = canRateCourse(user.id, course.id);
  const myRate = myRating(user.id, course.id);
  const courseRating = ratingSummary(course.teacher_user_id, course.id);

  // محتوى اترفع بالنموذج الجديد (content_nodes) ومالوش أصل قديم: بيتعرض هنا
  // لحد ما الترحيل الكامل يتم، عشان رفع المدرس يوصل للطالب على صفحة الكورس.
  const extraNodes = all<any>(
    `SELECT n.id, n.title, n.kind FROM content_nodes n
      WHERE n.course_id = ? AND n.parent_id IS NULL AND n.legacy_type IS NULL AND n.is_published = 1
      ORDER BY n.position, n.created_at`, course.id
  );
  const allItems = tree.flatMap((u: any) => u.lectures).flatMap((l: any) => l.sections).flatMap((s: any) => s.items);
  const assessmentIds = allItems.filter((i: any) => i.type === "assessment" && i.assessment_id).map((i: any) => i.assessment_id);
  const kinds: Record<string, string> = {};
  if (assessmentIds.length) {
    all<any>(`SELECT id, kind FROM assessments WHERE id IN (${assessmentIds.map(() => "?").join(",")})`, ...assessmentIds)
      .forEach((a: any) => { kinds[a.id] = a.kind; });
  }
  const groupOf = (sectionTitle: string, it: any) => {
    if (it.type === "assessment") return kinds[it.assessment_id] === "exam" ? "exam" : "submit";
    if (/امتحان|اختبار/.test(sectionTitle)) return "exam";
    if (/تطبيق|تمارين|واجب|حل/.test(sectionTitle)) return "practice";
    return "explain";
  };

  const hasSplit = allItems.some((i: any) => ["video_youtube", "video_file", "pdf", "analysis_file"].includes(i.type));
  const lectureCount = tree.reduce((n: number, u: any) => n + u.lectures.length, 0);
  // ترتيب المحاضرات في الكورس كله، عليه بيتحسب موعد النزول من الجدول.
  const lectureIndex = new Map<string, number>();
  let lectureSeq = 0;
  for (const u of tree) for (const l of u.lectures) lectureIndex.set(l.id, ++lectureSeq);

  // أول عنصر مفتوح لسه ما خلصش: عليه شارة «كمّل من هنا».
  const firstOpenLeaf = (nodes: any[]): any => {
    for (const n of nodes) {
      if (n.locked) continue;
      if (n.type === "section") {
        const c = firstOpenLeaf(n.children ?? []);
        if (c) return c;
        continue;
      }
      if (!n.done) return n;
    }
    return null;
  };
  let nextItemId: string | null = null;
  let nextLectureId: string | null = null;
  for (const u of tree) {
    for (const l of u.lectures) {
      const leaf = firstOpenLeaf(lectureTree(l.id, user.id));
      if (leaf) { nextItemId = leaf.content_item_id ?? null; nextLectureId = l.id; break; }
    }
    if (nextItemId) break;
  }

  return (
    <div className="page crs">
      <Breadcrumb items={[{ label: "كورساتي", href: "/app/student/courses" }, { label: course.title }]} />
      <div className="crs-cover">
        <CourseCoverBox course={{ ...course, subject_name: meta?.subject_name }} className={course.cover_svg ? "crs-cover-img" : ""} />
        <div className="crs-cover-cap">
          <div className="crs-cover-tags">
            {meta?.subject_name ? <span className="crs-cover-tag">{meta.subject_name}</span> : null}
            {gradeBadge(meta?.grade_name) ? <span className="crs-cover-tag">{gradeBadge(meta?.grade_name)}</span> : null}
          </div>
          <div className="crs-cover-title">{course.title}</div>
        </div>
      </div>

      <header className="crs-head">
        <div className="crs-head-main">
          <h1 className="crs-title sr-only">{course.title}</h1>
          <Link href={`/teachers/${course.teacher_user_id}`} className="crs-teacher-line">
            <span className="crs-teacher-ava">{teacherInitials || "ن"}</span>
            <VerifiedName name={teacherName} verified={!!teacher?.is_verified} size={15} textClass="crs-teacher-name" />
            <ChevronLeft size={15} style={{ marginInlineStart: "auto", opacity: .5 }} />
          </Link>
          <div className="crs-badges">
            <span className="badge badge-success">{pct(progress.percent)} مكتمل</span>
            <span className="badge">{pl(lectureCount, "محاضرة واحدة", "محاضرتان", "محاضرات")}</span>
          </div>
          <div style={{ marginTop: 10 }}><Progress value={progress.percent} /></div>
        </div>
      </header>

      {hasSplit ? (
        <div className="row gap-8 wrap" style={{ marginBottom: 12 }}>
          <Link className="btn btn-outline btn-sm" href={`/app/student/courses/${course.id}/split`}>
            <Columns2 size={15} /> الشاشة المقسومة: فيديو وملف جانب بعض
          </Link>
        </div>
      ) : null}

      {sp.error ? <div style={{ marginBottom: 12 }}><Alert tone="warn">{sp.error}</Alert></div> : null}

      <div className="crs-units">
        {tree.map((unit: any, ui: number) => (
          <section key={unit.id} className="crs-unit">
            <div className="crs-unit-head">
              <h2>{unit.title}</h2>
              <span className="xs muted">{pl(unit.lectures.length, "محاضرة واحدة", "محاضرتان", "محاضرات")}</span>
            </div>
            <div className="crs-lectures">
              {unit.lectures.map((l: any, li: number) => {
                const grouped: Record<string, any[]> = { explain: [], practice: [], submit: [], exam: [] };
                l.sections.forEach((s: any) => {
                  s.items.forEach((it: any) => { grouped[groupOf(String(s.title ?? ""), it)].push({ ...it, section: s }); });
                });
                const itemCount = Object.values(grouped).reduce((n, arr) => n + arr.length, 0);
                // موعد النزول بيقفل المحاضرة لحد معادها، من غير أي اعتماد على الإشعار.
                const rel = releaseAtFor(course, l.id, lectureIndex.get(l.id) ?? 0);
                const notYet = !isReleased(rel.at);
                const lecLock = notYet ? `هتفتح ${whenLabel(rel.at)}` : lectureLockReason(l.id, user.id);
                if (itemCount === 0) {
                  return (
                    <div key={l.id} className="lec-acc lec-acc-empty">
                      <div className="lec-acc-head">
                        <span className="lec-acc-text">
                          <span className="lec-acc-title">{l.title}</span>
                          <span className="lec-acc-hint">مفيش عناصر في المحاضرة لسه</span>
                        </span>
                      </div>
                    </div>
                  );
                }
                return (
                  <details key={l.id} className="lec-acc" open={l.id === nextLectureId ? true : undefined}>
                    <summary className="lec-acc-head">
                      <span className="lec-acc-text">
                        <span className="lec-acc-title">{l.title}</span>
                        {lecLock ? <span className="lec-lock-line"><Lock size={12} /> {lecLock}</span> : null}
                        {l.summary && !lecLock ? <LectureDesc text={l.summary} /> : null}
                      </span>
                      {lecLock ? <span className="lec-lock" title={lecLock} aria-label="مقفولة"><Lock size={13} /></span> : null}
                      {l.id === nextLectureId && !lecLock ? <span className="nrow-next lec-next">كمّل من هنا</span> : null}
                      <ChevronDown size={16} className="lec-acc-chev" />
                    </summary>

                    <div className="lec-acc-body">
                      <NodeRows nodes={lectureTree(l.id, user.id)} nextId={nextItemId} />
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <section className="card card-pad" style={{ marginTop: 16 }}>
        <div className="row between gap-8 wrap">
          <h3 style={{ fontSize: "1rem" }}>تقييمك للكورس</h3>
          <RatingChip avg={courseRating.avg} count={courseRating.count} className="badge" />
        </div>
        {myRate ? (
          <p className="small muted" style={{ marginTop: 8 }}>قيّمت الكورس {num(myRate.stars)} من 5. شكرًا ليك.</p>
        ) : rateOpen ? (
          <form action={rateCourseAction} className="row gap-8 wrap" style={{ marginTop: 10, alignItems: "center" }}>
            <input type="hidden" name="courseId" value={course.id} />
            <input type="hidden" name="back" value={`/app/student/courses/${course.id}`} />
            <span className="small muted">قيّم من 1 لـ5:</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="row gap-4 small" style={{ alignItems: "center" }}>
                <input type="radio" name="stars" value={n} required /> {num(n)}
              </label>
            ))}
            <SubmitButton className="btn btn-primary btn-sm">ابعت التقييم</SubmitButton>
          </form>
        ) : (
          <p className="small muted" style={{ marginTop: 8 }}>التقييم بيفتح بعد ما تخلّص أول عنصر من الكورس.</p>
        )}
        {sp.rateError ? <div style={{ marginTop: 10 }}><Alert tone="warn">{sp.rateError}</Alert></div> : null}
      </section>

      {extraNodes.length ? (
        <section className="crs-unit">
          <div className="crs-unit-head">
            <h2>محتوى مرفوع جديد</h2>
            <span className="xs muted">{pl(extraNodes.length, "عنصر واحد", "عنصران", "عناصر")}</span>
          </div>
          <div className="stack gap-8">
            {extraNodes.map((n: any) => (
              <Link key={n.id} href={`/app/student/courses/${course.id}/node/${n.id}`} className="row between gap-8 soft-panel" style={{ padding: "10px 12px" }}>
                <span className="small strong">{n.title}</span>
                <span className="xs muted">{n.kind === "video" ? "فيديو" : n.kind === "file" ? "ملف" : n.kind === "exam" ? "امتحان" : n.kind === "assignment" ? "واجب" : "محتوى"}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="crs-support" id="support">
        <div className="row between gap-8">
          <h3>الدعم</h3>
          <span className="pill">دعم الكورس</span>
        </div>
        {supportOpen ? (
          <>
            <p className="small muted" style={{ marginTop: 4 }}>
              {support?.reply_hours ? `مواعيد الرد: ${support.reply_hours}. ` : ""}
              {support?.reply_note ? support.reply_note : "ابعت سؤالك والمدرس هيرد عليك هنا."}
            </p>
            {support?.whatsapp ? (
              <a className="btn btn-outline btn-sm" href={`https://wa.me/20${String(support.whatsapp).replace(/^0+/, "")}`} target="_blank" rel="noreferrer">
                واتساب المدرس
              </a>
            ) : null}
            <form action={createTicketAction} className="form-grid-1" style={{ marginTop: 10 }}>
              <input type="hidden" name="scope" value="course" />
              <input type="hidden" name="scopeId" value={course.id} />
              <input type="hidden" name="category" value="سؤال في الكورس" />
              <label className="field"><span className="label">عنوان السؤال</span>
                <input className="input" name="subject" required placeholder="اكتب عنوان قصير للسؤال" />
              </label>
              <label className="field"><span className="label">التفاصيل</span>
                <textarea className="textarea" name="body" required placeholder="اشرح سؤالك بالتفصيل" />
              </label>
              <SubmitButton className="btn btn-primary btn-sm">ابعت السؤال للمدرس</SubmitButton>
            </form>
          </>
        ) : (
          <p className="small muted" style={{ marginTop: 4 }}>
            المدرس مقفل دعم الكورس دلوقتي. لو عندك مشكلة في الحساب أو التطبيق، دعم نِلِمّها موجود دايمًا.
          </p>
        )}
        <div className="stack gap-6" style={{ marginTop: 12 }}>
          {myTickets.map((t) => (
            <Link key={t.id} href={`/app/support/${t.id}`} className="soft-panel row between gap-8 hoverable">
              <span>
                <div className="small strong">{t.subject}</div>
                <div className="xs muted">{fmtRelative(t.updated_at)}</div>
              </span>
              <StatusBadge value={t.status} />
            </Link>
          ))}
        </div>
        <p className="xs muted" style={{ marginTop: 10 }}>
          للفواتير والحساب والتطبيق: <Link href="/app/support">دعم نِلِمّها</Link>.
        </p>
      </section>
    </div>
  );
}
