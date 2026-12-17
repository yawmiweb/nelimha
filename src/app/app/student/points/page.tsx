import { Empty, PageHead } from "@/components/ui";
import { StatTile } from "@/components/StatTile";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { courseLeaderboardRows, enrolledCourses, maskName, studentStats } from "@/lib/student";
import { ar, fmtDate } from "@/lib/format";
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
        <StatTile label="إجمالي النقاط" value={ar(stats.points)} icon={<Flame size={17} />} hint="من التسليم والاجتياز والدرجات الكاملة" />
        <StatTile label="تقييمات مسلّمة" value={ar(stats.done)} icon={<Trophy size={17} />} hint="كل المحاولات اللي سلّمتها" />
        <StatTile label="شارات" value={ar(achievements.length)} icon={<Award size={17} />} hint="الشارات اللي كسبتها" />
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
                  {rows.length === 0 ? <Empty title="مفيش نقاط في الكورس ده لسه" hint="أول تسليم أو اجتياز هيظهر هنا." icon={<Trophy size={18} />} /> : rows.map((r, i) => (
                    <div key={r.id} className="row between gap-8" style={{ padding: "6px 0", borderBottom: i < rows.length - 1 ? "1px solid var(--line)" : "none" }}>
                      <span className="row gap-8">
                        <span className={`badge ${i === 0 ? "badge-warn" : ""}`}>{ar(i + 1)}</span>
                        <span className="small strong">{r.id === user.id ? "أنت" : (settings?.display_mode === "full" ? r.full_name : maskName(r.full_name))}</span>
                      </span>
                      <span className="small strong">{ar(r.total)} نقطة</span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          {courses.length === 0 ? <div className="card"><Empty title="مفيش كورسات لسه" hint="اشترك في كورس عشان تدخل لوحة الأوائل." icon={<Trophy size={20} />} /></div> : null}
        </div>
        <div className="stack gap-16">
          <section className="card">
            <div className="card-head"><h3>سجل النقاط</h3><Flame size={16} color="var(--accent)" /></div>
            <div className="card-body stack gap-8">
              {ledger.length === 0 ? <Empty title="مفيش حركة نقاط لسه" hint="كل نقطة بتاخدها بتتسجل هنا بسببها." icon={<Flame size={18} />} /> : ledger.map((l) => (
                <div key={l.id} className="row between gap-8">
                  <span className="small">{l.note || l.reason_key}</span>
                  <span className="row gap-8"><span className="xs muted">{fmtDate(l.created_at)}</span><span className="badge badge-success">{ar(l.points)}+</span></span>
                </div>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="card-head"><h3>شاراتي</h3><Award size={16} /></div>
            <div className="card-body stack gap-8">
              {achievements.length === 0 ? <Empty title="مفيش شارات لسه" hint="كمّل تقييماتك واجتزها عشان تفتح شارات." icon={<Award size={18} />} /> : achievements.map((a) => (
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
