import Link from "next/link";
import { BookOpen, ClipboardCheck, Users, Wallet } from "lucide-react";
import { KPI, PageHead, StatusBadge, Empty } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { fmtDateTime, fmtRelative, money } from "@/lib/format";

export default async function TeacherHome() {
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], "/app/teacher");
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

  return (
    <div className="page">
      <PageHead
        title={`لوحة ${profile?.display_name ?? user.full_name}`}
        sub={profile?.status === "approved" ? "حساب معتمد — يمكنك نشر الكورسات" : "حسابك غير معتمد بعد — لا يمكن نشر كورسات"}
        actions={<Link href="/app/teacher/courses" className="btn btn-primary btn-sm">إدارة الكورسات</Link>}
      />
      {profile && profile.status !== "approved" ? (
        <div className="alert alert-warn" style={{ marginBottom: 14 }}>
          حالة الاعتماد: {profile.status === "pending" ? "قيد المراجعة" : profile.status === "needs_info" ? "يحتاج استكمال" : profile.status}
          {profile.decision_note ? ` — ${profile.decision_note}` : ""}. تقدر تجهز الكورسات كمسودة، والنشر بعد الاعتماد.
        </div>
      ) : null}
      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <KPI label="كورساتي" value={courses.length} icon={<BookOpen size={16} />} hint={`${courses.filter((c) => c.status === "published").length} منشور`} />
        <KPI label="طلاب مشتركون" value={students} icon={<Users size={16} />} />
        <KPI label="طلبات تحتاج مراجعة" value={pendingOrders.length} icon={<Wallet size={16} />} />
        <KPI label="إجمالي المؤكد" value={money(revenue)} icon={<ClipboardCheck size={16} />} hint="المبالغ تُحصَّل مباشرة عليك" />
      </div>
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>طلبات اشتراك تحتاج مراجعة</h3><Link href="/app/teacher/orders" className="small">الكل</Link></div>
          <div className="card-body stack gap-8">
            {pendingOrders.length === 0 ? <Empty title="لا طلبات معلقة" /> : pendingOrders.map((o) => (
              <div key={o.id} className="soft-panel row between gap-8">
                <span>
                  <div className="small strong">{o.full_name} — {o.title}</div>
                  <div className="xs muted">{o.reference} · {fmtRelative(o.created_at)}</div>
                </span>
                <StatusBadge value={o.status} />
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h3>آخر التسليمات</h3></div>
          <div className="card-body stack gap-8">
            {attempts.length === 0 ? <Empty title="لا تسليمات بعد" /> : attempts.map((a) => (
              <div key={a.id} className="row between gap-8 small">
                <span>{a.full_name} — {a.title}</span>
                <span className="row gap-8"><span className="xs muted">{fmtDateTime(a.submitted_at)}</span><span className="badge badge-success">{Math.round(a.score ?? 0)}/{Math.round(a.max_score ?? 0)}</span></span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
