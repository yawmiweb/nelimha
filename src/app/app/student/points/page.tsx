import { Empty, PageHead } from "@/components/ui";
import { StatTile } from "@/components/StatTile";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { courseLeaderboardRows, enrolledCourses, maskName, studentStats } from "@/lib/student";
import { getPointsSettings, hiddenNames, periodStart } from "@/lib/points-settings";
import { agree, ar, countN, fmtDate } from "@/lib/format";
import { Award, Flame, Trophy } from "@/components/icons";

export default async function PointsPage() {
  const user = await requireRoles(["student"], "/app/student/points");
  const stats = studentStats(user.id);
  const courses = enrolledCourses(user.id);
  const ledger = all<any>(`SELECT * FROM points_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`, user.id);
  const achievements = all<any>(`SELECT a.*, b.name_ar, b.description FROM achievements a JOIN badges b ON b.key = a.badge_key WHERE a.user_id = ?`, user.id);

  const ps = getPointsSettings();
  const nameHidden = hiddenNames();
  const since = ps.enabled ? periodStart(ps.period) : null;
  const boards = !ps.enabled ? [] : courses.flatMap((c) => {
    const settings = all<any>(`SELECT * FROM leaderboard_settings WHERE course_id = ?`, c.id)[0];
    if (settings && settings.is_visible === 0) return [];
    return [{ course: c, settings, rows: courseLeaderboardRows(c.id, 8, since) }];
  });
  const active = boards.filter((b) => b.rows.length > 0);
  const quiet = boards.filter((b) => b.rows.length === 0);

  return (
    <div className="page">
      <PageHead title="النقاط والأوائل" sub="نقاط تحفيزية منفصلة تمامًا عن درجاتك الأكاديمية" />
      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <StatTile label="إجمالي النقاط" value={ar(stats.points)} icon={<Flame size={17} />} hint="من التسليم والاجتياز والدرجات الكاملة" />
        <StatTile label={agree(stats.done, { one: "تقييم مسلّم", two: "تقييمان مسلّمان", few: "تقييمات مسلّمة", many: "تقييمًا مسلّمًا" })} value={ar(stats.done)} icon={<Trophy size={17} />} hint="كل المحاولات اللي سلّمتها" />
        <StatTile label={agree(achievements.length, { one: "شارة", two: "شارتان", few: "شارات", many: "شارة" })} value={ar(achievements.length)} icon={<Award size={17} />} hint="الشارات اللي كسبتها" />
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="card-head"><h3>سجل النقاط</h3><Flame size={16} color="var(--accent)" /></div>
          <div className="card-body stack gap-8">
            {ledger.length === 0 ? <Empty title="مفيش حركة نقاط لسه" hint="كل نقطة بتاخدها بتتسجل هنا بسببها." icon={<Flame size={18} />} action={<a href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</a>} /> : ledger.map((l) => (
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
            {achievements.length === 0 ? <Empty title="مفيش شارات لسه" hint="كمّل كل تقييماتك واجتازها عشان تفتح شارات." icon={<Award size={18} />} action={<a href="/app/student/tasks" className="btn btn-primary btn-sm">شوف تقييماتك</a>} /> : achievements.map((a) => (
              <div key={a.id} className="soft-panel">
                <div className="small strong">{a.name_ar}</div>
                <div className="xs muted">{a.description}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="row between" style={{ marginBottom: 12, alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: "1.05rem" }}>الأوائل في كورساتك</h2>
        <span className="xs muted">{ps.enabled
          ? `ترتيب النقاط ${ps.period === "week" ? "من بداية الأسبوع" : ps.period === "month" ? "من بداية الشهر" : "في آخر 180 يوم"}`
          : "لوحة الأوائل مقفولة من إعدادات المنصة"}</span>
      </div>

      {active.length > 0 ? (
        <div className="grid-2" style={{ marginBottom: 16 }}>
          {active.map((b) => (
            <section key={b.course.id} className="card">
              <div className="card-head">
                <h3 style={{ fontSize: "1rem" }}>{b.course.title}</h3>
                <span className="badge badge-brand">الأوائل</span>
              </div>
              <div className="card-body stack gap-8">
                {b.rows.map((r, i) => (
                  <div key={r.id} className="row between gap-8" style={{ padding: "6px 0", borderBottom: i < b.rows.length - 1 ? "1px solid var(--line)" : "none" }}>
                    <span className="row gap-8">
                      <span className={`badge ${i === 0 ? "badge-warn" : ""}`}>{ar(i + 1)}</span>
                      <span className="small strong">{r.id === user.id ? "أنت"
                        : ps.display === "hidden" ? "طالب"
                        : nameHidden.has(r.id) ? maskName(r.full_name)
                        : (ps.display === "full" || b.settings?.display_mode === "full") ? r.full_name
                        : maskName(r.full_name)}</span>
                    </span>
                    <span className="small strong">{countN(r.total, "point")}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {ps.enabled && quiet.length > 0 ? (
        <section className="card">
          <div className="card-head"><h3>كورسات لسه مفيش فيها نقاط</h3><Trophy size={16} color="var(--accent)" /></div>
          <div className="card-body stack gap-8">
            {quiet.map((b, i) => (
              <div key={b.course.id} className="row between gap-8" style={{ padding: "6px 0", borderBottom: i < quiet.length - 1 ? "1px solid var(--line)" : "none" }}>
                <span className="small strong">{b.course.title}</span>
                <span className="badge">{countN(0, "point")}</span>
              </div>
            ))}
            <div className="xs muted" style={{ paddingTop: 4 }}>أول تسليم أو اجتياز في أي كورس منهم هيظهر هنا.</div>
          </div>
        </section>
      ) : null}

      {!ps.enabled ? (
        <div className="card"><Empty title="لوحة الأوائل مقفولة" hint="الإدارة قافلة الترتيب العام دلوقتي. نقاطك وسجلّك لسه بيتسجلوا عادي." icon={<Trophy size={20} />} /></div>
      ) : boards.length === 0 ? <div className="card"><Empty title="مفيش كورسات لسه" hint="اشترك في كورس عشان تدخل لوحة الأوائل." icon={<Trophy size={20} />} action={<a href="/courses" className="btn btn-primary btn-sm">اكتشف كورسات</a>} /></div> : null}
    </div>
  );
}
