import { pct, countN } from "@/lib/format";
import { notFound } from "next/navigation";
import { get } from "@/lib/db";
import { reportData } from "@/lib/wa-campaign";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "تقرير الطالب | نِلِمّها" };

function fmt(d: string | null) {
  if (!d) return "غير محدد";
  try { return new Date(d).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); }
  catch { return String(d).slice(0, 10); }
}

export default async function ReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = get<any>(`SELECT * FROM wa_report_tokens WHERE token = ?`, token);
  if (!row) notFound();
  const data = reportData(row.student_user_id, row.course_id, row.period_days ?? null);
  if (!data) notFound();
  const note = row.note || data.note;
  const level = data.avg === null ? "لسه مفيش قياس" : data.avg >= 85 ? "ممتاز" : data.avg >= 60 ? "متوسط" : "محتاج دعم";

  return (
    <main className="rpt" dir="rtl">
      <div className="rpt-tools"><PrintButton /></div>

      <article className="rpt-sheet">
        <header className="rpt-cover">
          <div className="rpt-cover-top">
            <span className="rpt-brand">نِلِمّها</span>
            <span className="rpt-period">{data.period}</span>
          </div>
          <h1>{data.student.full_name}</h1>
          <p className="rpt-cover-sub">{data.course.title} · {data.course.teacher_name}</p>
          <div className="rpt-chips">
            <span className="rpt-chip">شفت <b>{data.watched}</b> من {countN(data.total, "lecture")}</span>
            <span className="rpt-chip"><b>{data.notPassed}</b> من الامتحانات مش متعدّية</span>
            <span className="rpt-chip"><b>{data.missingHw}</b> من الواجبات مش مسلَّمة</span>
            <span className="rpt-chip"><b>{data.avg !== null ? `${pct(data.avg)}` : "غير محدد"}</b> متوسط الدرجات</span>
          </div>
        </header>
      </article>

      <article className="rpt-sheet">
        <h2 className="rpt-h2">المحاضرات بالتفصيل</h2>
        <div className="rpt-groups">
          {data.groups.map((g: any, gi: number) => (
            <section key={g.id} className="rpt-group">
              <header className="rpt-gh">
                <span className="rpt-gn">{gi + 1}</span>
                <span className="rpt-gt">{g.title}</span>
                <span className="rpt-gd">{fmt(g.date)}</span>
              </header>
              <ul className="rpt-items">
                {g.items.map((it: any) => (
                  <li key={it.key} className={it.ok ? "ok" : "miss"}>
                    <span className="rpt-dot" />
                    <span className="rpt-il">
                      <b>{it.label}</b>
                      {it.sub && it.sub !== it.label ? <span className="rpt-is">{it.sub}</span> : null}
                    </span>
                    <span className="rpt-pill">{it.value}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!data.groups.length && <p className="rpt-empty">مفيش بنود في الفترة دي.</p>}
        </div>
      </article>

      <article className="rpt-sheet">
        <h2 className="rpt-h2">الخلاصة</h2>
        <ul className="rpt-summary">
          <li><span>متأخر عن</span><b>{countN(data.behind, "lecture")}</b></li>
          <li><span>امتحانات مش متعدّية</span><b>{data.notPassed}</b></li>
          <li><span>واجبات مش مسلَّمة</span><b>{data.missingHw}</b></li>
          <li><span>المستوى</span><b>{level}</b></li>
          {data.behindFrom && <li><span>متأخر من محاضرة</span><b>{data.behindFrom}</b></li>}
        </ul>
        <div className="rpt-note"><p>{note}</p></div>
        <footer className="rpt-foot">
          <span>التقرير ده متولّد من بيانات الطالب على منصة نِلِمّها.</span>
          <span>{data.course.title} · {data.period}</span>
        </footer>
      </article>
    </main>
  );
}
