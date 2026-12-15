import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { courseLeaderboardRows, enrolledCourses, maskName, studentStats } from "@/lib/student";
import { fmtDate } from "@/lib/format";
import { Award, Flame, Trophy } from "lucide-react";

export default async function PointsPage() {
  const user = await requireUser("/app/student/points");
  const stats = studentStats(user.id);
  const courses = enrolledCourses(user.id);
  const ledger = all<any>(`SELECT * FROM points_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`, user.id);
  const achievements = all<any>(`SELECT a.*, b.name_ar, b.description FROM achievements a JOIN badges b ON b.key = a.badge_key WHERE a.user_id = ?`, user.id);

  return (
    <div className="page">
      <PageHead title="النقاط والأوائل" sub="نقاط تحفيزية منفصلة تمامًا عن درجاتك الأكاديمية" />
      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <div className="kpi"><span className="kpi-label">إجمالي النقاط</span><span className="kpi-value">{stats.points}</span><span className="xs muted">من التسليم والاجتياز والدرجات الكاملة</span></div>
        <div className="kpi"><span className="kpi-label">تقييمات مسلّمة</span><span className="kpi-value">{stats.done}</span></div>
        <div className="kpi"><span className="kpi-label">شارات</span><span className="kpi-value">{achievements.length}</span></div>
      </div>
      <div className="grid-2">
        <div className="stack gap-16">
          {courses.map((c) => {
            const settings = all<any>(`SELECT * FROM leaderboard_settings WHERE course_id = ?`, c.id)[0];
            if (settings && settings.is_visible === 0) return null;
            const rows = courseLeaderboardRows(c.id, 8);
            return (
              <section key={c.id} className="card">
                <div className="card-head"><h3 style={{ fontSize: "1rem" }}>أوائل: {c.title}</h3><Trophy size={16} color="var(--accent)" /></div>
                <div className="card-body stack gap-8">
                  {rows.length === 0 ? <p className="small muted">لا نقاط بعد.</p> : rows.map((r, i) => (
                    <div key={r.id} className="row between gap-8" style={{ padding: "6px 0", borderBottom: i < rows.length - 1 ? "1px solid var(--line)" : "none" }}>
                      <span className="row gap-8">
                        <span className={`badge ${i === 0 ? "badge-warn" : ""}`}>{i + 1}</span>
                        <span className="small strong">{r.id === user.id ? "أنت" : (settings?.display_mode === "full" ? r.full_name : maskName(r.full_name))}</span>
                      </span>
                      <span className="small strong">{r.total} نقطة</span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          {courses.length === 0 ? <div className="card card-pad"><p className="small muted">اشترك في كورس لتظهر في لوحة الأوائل.</p></div> : null}
        </div>
        <div className="stack gap-16">
          <section className="card">
            <div className="card-head"><h3>سجل النقاط</h3><Flame size={16} color="var(--accent)" /></div>
            <div className="card-body stack gap-8">
              {ledger.length === 0 ? <p className="small muted">لا يوجد سجل بعد.</p> : ledger.map((l) => (
                <div key={l.id} className="row between gap-8">
                  <span className="small">{l.note || l.reason_key}</span>
                  <span className="row gap-8"><span className="xs muted">{fmtDate(l.created_at)}</span><span className="badge badge-success">+{l.points}</span></span>
                </div>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="card-head"><h3>شاراتي</h3><Award size={16} /></div>
            <div className="card-body stack gap-8">
              {achievements.length === 0 ? <p className="small muted">لا شارات بعد.</p> : achievements.map((a) => (
                <div key={a.id} className="soft-panel">
                  <div className="small strong">{a.name_ar}</div>
                  <div className="xs muted">{a.description}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
