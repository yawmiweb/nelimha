import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, PageHead, Pct, Progress, SectionCard, StatusBadge } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { courseProgress } from "@/lib/student";
import { ar, fmtDate, fmtDateTime, money, pct, plainGrade } from "@/lib/format";
import { AccountId } from "@/components/AccountId";
import { idOf } from "@/lib/account-id";
import { UserRound } from "@/components/icons";

export const metadata = { title: "ملف الطالب | نِلِمّها" };
export const dynamic = "force-dynamic";

export default async function TeacherStudentFile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireTeacherArea("/app/teacher/students", ["teacher", "teacher_team", "admin", "academy"]);

  // المدرس يشوف الطلبة المشتركين في كورساته بس
  const owns = get<any>(
    `SELECT 1 AS x FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.student_user_id = ? AND c.teacher_user_id = ? LIMIT 1`, id, user.id
  );
  if (!owns) notFound();

  const student = get<any>(
    `SELECT u.id, u.full_name, u.phone, u.created_at, u.status AS account_status,
            p.governorate, p.guardian_phone, p.status AS file_status, p.submitted_at,
            g.name_ar AS grade_name, b.name_ar AS branch_name, s.name_ar AS system_name,
            ay.label AS year_label
       FROM users u
       LEFT JOIN student_profiles p ON p.user_id = u.id
       LEFT JOIN grade_levels g ON g.id = p.grade_level_id
       LEFT JOIN branches b ON b.id = p.branch_id
       LEFT JOIN education_systems s ON s.id = p.education_system_id
       LEFT JOIN academic_years ay ON ay.id = p.academic_year_id
      WHERE u.id = ?`, id
  );
  if (!student) notFound();

  const courses = all<any>(
    `SELECT c.id, c.title, e.status, e.starts_at, e.expires_at,
            (SELECT COUNT(*) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = ? AND at.status <> 'in_progress') AS attempts,
            (SELECT COALESCE(AVG(at.score * 100.0 / NULLIF(at.max_score,0)),0) FROM assessment_attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.student_user_id = ? AND at.status <> 'in_progress') AS avg_score
       FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.student_user_id = ? AND c.teacher_user_id = ?
      ORDER BY e.created_at DESC`, id, id, id, user.id
  );

  const attempts = all<any>(
    `SELECT at.id, at.score, at.max_score, at.status, at.submitted_at, at.is_late, at.late_reason,
            a.title AS assessment_title, a.kind, c.title AS course_title
       FROM assessment_attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
      WHERE at.student_user_id = ? AND c.teacher_user_id = ? AND at.status <> 'in_progress'
      ORDER BY at.submitted_at DESC LIMIT 12`, id, user.id
  );

  const orders = all<any>(
    `SELECT o.id, o.amount_cents, o.status, o.created_at, c.title AS course_title
       FROM subscription_orders o JOIN courses c ON c.id = o.course_id
      WHERE o.student_user_id = ? AND c.teacher_user_id = ? AND o.status = 'confirmed'
      ORDER BY o.created_at DESC LIMIT 10`, id, user.id
  );

  const rows = courses.map((c) => ({ ...c, progress: courseProgress(id, c.id) }));
  const totalAttempts = rows.reduce((n, c) => n + Number(c.attempts ?? 0), 0);
  const avgAll = attempts.length
    ? attempts.reduce((n, a) => n + (Number(a.max_score) ? (Number(a.score) * 100) / Number(a.max_score) : 0), 0) / attempts.length
    : 0;
  const avgProgress = rows.length ? rows.reduce((n, c) => n + Number(c.progress.percent ?? 0), 0) / rows.length : 0;

  // الطالب اللي قافل «المدرس يقدر يتواصل معايا» مايتعرضش رقمه للمدرس.
  // عمود النوع بيتضاف بإجراء oneoff، فلو لسه مش موجود الصفحة ماتقفش
  // النوع والديانة واللغة التانية: بتتسجل في التسجيل، والمدرس بيفتحها كاملة في ملف الطالب.
  let prof: any = null;
  try {
    prof = get<any>(`SELECT gender, religion, second_language FROM student_profiles WHERE user_id = ?`, id) ?? null;
  } catch { prof = null; }
  const gender: string | null = prof?.gender ?? null;
  const religion: string | null = prof?.religion ?? null;
  const secondLang: string | null = prof?.second_language ?? null;
  const canContact = (get<any>(`SELECT value FROM user_privacy WHERE user_id = ? AND key = 'teacher_contact'`, id)?.value ?? "1") === "1";
  const hiddenPhone = "قافل التواصل";
  const facts: { label: string; value: string }[] = [
    { label: "الموبايل", value: canContact ? (student.phone ?? "غير محدد") : hiddenPhone },
    { label: "النظام", value: student.system_name ?? "غير محدد" },
    { label: "الصف", value: plainGrade(student.grade_name) || "غير محدد" },
    { label: "الشعبة", value: student.branch_name ?? "غير محدد" },
    { label: "المحافظة", value: student.governorate ?? "غير محدد" },
    { label: "موبايل ولي الأمر", value: canContact ? (student.guardian_phone ?? "غير محدد") : hiddenPhone },
    ...(gender ? [{ label: "النوع", value: pick(gender, { male: "ذكر", female: "أنثى" }) }] : []),
    ...(religion ? [{ label: "الديانة", value: pick(religion, { muslim: "مسلم", christian: "مسيحي", other: "أخرى" }) }] : []),
    ...(secondLang && secondLang !== "none" ? [{ label: "اللغة التانية", value: pick(secondLang, { french: "فرنساوي", german: "ألماني", italian: "إيطالي", spanish: "إسباني" }) }] : []),
    { label: "السنة الدراسية", value: student.year_label ? `\u2066${ar(student.year_label)}\u2069` : "غير محدد" },
    { label: "ملف الطالب", value: student.file_status ? labelOfFile(String(student.file_status)) : "غير محدد" },
  ];

  return (
    <div className="page">
      <PageHead
        title={student.full_name}
        sub={`ملف الطالب عند المدرس، بيبان للطلبة المشتركين في كورساتك بس`}
        actions={<Link href="/app/teacher/students" className="btn btn-outline btn-sm">رجوع لطلابي</Link>}
      />

      <div className="stack gap-14">
        <SectionCard title="البيانات الأساسية">
          <div className="row between gap-10" style={{ flexWrap: "wrap", marginBottom: 12 }}>
            <span className="row gap-8" style={{ alignItems: "center" }}>
              <AccountId id={idOf(student)} />
              <StatusBadge value={student.account_status} />
            </span>
            <span className="xs muted">معانا من {fmtDate(student.created_at)}</span>
          </div>
          <dl className="fact-grid">
            {facts.map((f) => (
              <div key={f.label} className="fact">
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>

        <SectionCard title="الأرقام في كورساتك">
          <div className="stat-row">
            <div className="stat"><span className="stat-num">{ar(rows.length)}</span><span className="stat-lab">كورسات</span></div>
            <div className="stat"><span className="stat-num"><Pct value={avgProgress} /></span><span className="stat-lab">متوسط التقدم</span></div>
            <div className="stat"><span className="stat-num">{ar(totalAttempts)}</span><span className="stat-lab">تقييمات مسلّمة</span></div>
            <div className="stat"><span className="stat-num"><Pct value={avgAll} /></span><span className="stat-lab">متوسط الدرجات</span></div>
          </div>
        </SectionCard>

        <SectionCard title="كورساتك مع الطالب">
          {rows.length === 0 ? (
            <Empty title="مفيش كورس مشترك" hint="الطالب مش مشترك في أي كورس من كورساتك." icon={<UserRound size={20} />} />
          ) : (
            <div className="stack gap-10">
              {rows.map((c) => (
                <div key={c.id} className="soft-panel">
                  <div className="row between gap-8" style={{ flexWrap: "wrap" }}>
                    <Link href={`/app/teacher/courses/${c.id}`} className="strong">{c.title}</Link>
                    <StatusBadge value={c.status} />
                  </div>
                  <div className="row between gap-8" style={{ marginTop: 8, flexWrap: "wrap" }}>
                    <span className="prog-inline" style={{ flex: 1, minWidth: 140 }}>
                      <Progress value={c.progress.percent} />
                    </span>
                    <span className="pct-chips">
                      <span className="pct-chip">التقدم <Pct value={Number(c.progress.percent)} /></span>
                      <span className="pct-chip">{ar(Number(c.attempts ?? 0))} تقييم</span>
                      <span className="pct-chip">متوسط الدرجات <Pct value={Number(c.avg_score ?? 0)} /></span>
                    </span>
                  </div>
                  <div className="xs muted" style={{ marginTop: 6 }}>
                    {c.expires_at ? `الاشتراك لحد ${fmtDate(c.expires_at)}` : "بدون تاريخ انتهاء"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="آخر التقييمات">
          {attempts.length === 0 ? (
            <p className="small muted">لسه مسلّمش أي تقييم في كورساتك.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>التقييم</th><th>الكورس</th><th>الدرجة</th><th>سلّم إمتى</th></tr></thead>
                <tbody>
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="strong">{a.assessment_title}</td>
                      <td className="small muted">{a.course_title}</td>
                      <td className="strong">
                        {a.max_score ? `${ar(Number(a.score ?? 0))} / ${ar(Number(a.max_score))}` : "غير محدد"}
                        <span className="xs muted"> (<Pct value={a.max_score ? (Number(a.score) * 100) / Number(a.max_score) : 0} />)</span>
                      </td>
                      <td className="xs muted">{a.submitted_at ? fmtDateTime(a.submitted_at) : "غير محدد"}{a.is_late ? (a.late_reason === "network" ? " · متأخر · النت اتقطع (حسب الجهاز)" : " · متأخر") : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="المدفوعات المؤكدة">
          {orders.length === 0 ? (
            <p className="small muted">مفيش دفعة مؤكدة على كورساتك.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>الكورس</th><th>المبلغ</th><th>التاريخ</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>{o.course_title}</td>
                      <td className="strong">{money(o.amount_cents)}</td>
                      <td className="xs muted">{fmtDate(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function pick(v: string | null | undefined, map: Record<string, string>) {
  if (!v) return "غير محدد";
  return map[v] ?? v;
}

function labelOfFile(v: string) {
  const map: Record<string, string> = {
    draft: "لسه بيتسجل",
    pending: "مستني مراجعة",
    needs_info: "محتاج بيانات",
    approved: "مقبول",
    rejected: "مرفوض",
    suspended: "موقوف",
  };
  return map[v] ?? v;
}
