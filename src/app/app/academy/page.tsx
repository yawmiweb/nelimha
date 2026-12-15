import Link from "next/link";
import { KPI, PageHead, StatusBadge } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { money } from "@/lib/format";
import { RoleCard } from "@/components/RoleCard";

export default async function AcademyHome() {
  const user = await requireRoles(["academy"], "/app/academy");
  const profile = get<any>(`SELECT * FROM academy_profiles WHERE user_id = ?`, user.id);
  const branches = all<any>(`SELECT * FROM academy_branches WHERE academy_user_id = ?`, user.id);
  const courses = all<any>(`SELECT * FROM courses WHERE academy_user_id = ? OR teacher_user_id = ?`, user.id, user.id);
  const ids = courses.map((c) => c.id);
  const students = ids.length
    ? get<any>(`SELECT COUNT(DISTINCT student_user_id) c FROM enrollments WHERE course_id IN (${ids.map(() => "?").join(",")}) AND status='active'`, ...ids)?.c ?? 0
    : 0;
  const revenue = ids.length
    ? get<any>(`SELECT COALESCE(SUM(amount_cents),0) s FROM subscription_orders WHERE course_id IN (${ids.map(() => "?").join(",")}) AND status='confirmed'`, ...ids)?.s ?? 0
    : 0;
  return (
    <div className="page">
      <RoleCard user={user} />
      <PageHead
        title={profile?.name ?? "الأكاديمية"}
        sub={profile?.status === "approved" ? "حساب معتمد" : "حسابك قيد الاعتماد"}
        actions={<Link href="/app/teacher/courses" className="btn btn-primary btn-sm">إدارة الكورسات</Link>}
      />
      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <KPI label="الفروع" value={branches.length} />
        <KPI label="الكورسات" value={courses.length} hint={`${courses.filter((c) => c.status === "published").length} منشور`} />
        <KPI label="طلاب مشتركون" value={students} />
        <KPI label="إجمالي المؤكد" value={money(revenue)} />
      </div>
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>الفروع</h3><Link href="/app/academy/branches" className="small">إدارة</Link></div>
          <div className="card-body stack gap-8">
            {branches.length === 0 ? <p className="small muted">لا فروع بعد.</p> : branches.map((b) => (
              <div key={b.id} className="soft-panel">
                <div className="small strong">{b.name}</div>
                <div className="xs muted">{b.address} · {b.phone}</div>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h3>الكورسات</h3><Link href="/app/academy/courses" className="small">الكل</Link></div>
          <div className="card-body stack gap-8">
            {courses.length === 0 ? <p className="small muted">لا كورسات.</p> : courses.map((c) => (
              <div key={c.id} className="row between gap-8">
                <span className="small">{c.title}</span>
                <StatusBadge value={c.status} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
