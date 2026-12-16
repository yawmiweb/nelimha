import { notFound } from "next/navigation";
import { get } from "@/lib/db";
import { reportData } from "@/lib/wa-campaign";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "تقرير الطالب | نِلِمّها" };

const PERIODS = [
  { key: "7", label: "آخر أسبوع" },
  { key: "30", label: "آخر ٣٠ يوم" },
  { key: "60", label: "آخر ٦٠ يوم" },
  { key: "all", label: "من بداية الكورس" },
];

function fmt(d: string | null) {
  if (!d) return "—";
  try { return new Date(d).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }); }
  catch { return String(d).slice(0, 10); }
}

export default async function ReportPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ p?: string }>;
}) {
  const { token } = await params;
  const { p } = await searchParams;
  const row = get<any>(`SELECT * FROM wa_report_tokens WHERE token = ?`, token);
  if (!row) notFound();
  const periodDays = row.period_days ?? null;
  const data = reportData(row.student_user_id, row.course_id, periodDays);
  if (!data) notFound();
  const note = row.note || data.note;
  const level = data.avg === null ? "لسه مفيش قياس" : data.avg >= 85 ? "ممتاز" : data.avg >= 60 ? "متوسط" : "محتاج دعم";

  return (
    <main className="rpt" dir="rtl">
      <div className="rpt-tools">
        <PrintButton />
      </div>

      <article className="rpt-sheet rpt-page">
        <header className="rpt-head">
          <div>
            <span className="rpt-brand">نِلِمّها</span>
            <h1>تقرير متابعة الطالب</h1>
            <p className="rpt-sub">{data.period} · {fmt(new Date().toISOString())}</p>
          </div>
        </header>
        <dl className="rpt-facts">
          <div><dt>الطالب</dt><dd>{data.student.full_name}</dd></div>
          <div><dt>الكورس</dt><dd>{data.course.title}</dd></div>
          <div><dt>المدرس</dt><dd>{data.course.teacher_name}</dd></div>
          <div><dt>المادة</dt><dd>{data.course.subject_name ?? "—"}</dd></div>
          <div><dt>ولي الأمر</dt><dd>{data.guardian?.full_name ?? "—"}</dd></div>
          <div><dt>الفترة</dt><dd>{data.period}</dd></div>
        </dl>
        <section className="rpt-stats">
          <div className="rpt-stat"><b>{data.watched} / {data.total}</b><span>محاضرات اتفرج عليها</span></div>
          <div className="rpt-stat"><b>{data.notPassed}</b><span>امتحانات مش متعدّية</span></div>
          <div className="rpt-stat"><b>{data.missingHw}</b><span>واجبات مش مسلَّمة</span></div>
          <div className="rpt-stat"><b>{data.avg !== null ? `${data.avg}٪` : "—"}</b><span>متوسط الدرجات</span></div>
        </section>
      </article>

      <article className="rpt-sheet rpt-page">
        <h2 className="rpt-h2">المحاضرات</h2>
        <table className="rpt-table">
          <thead><tr><th>المحاضرة</th><th>التاريخ</th><th>الحالة</th></tr></thead>
          <tbody>
            {data.lectures.map((l: any) => (
              <tr key={l.id}>
                <td>{l.title}</td><td>{fmt(l.date)}</td>
                <td className={l.watched ? "ok" : "miss"}>{l.watched ? "اتفرج عليها" : "ما اتفرجش"}</td>
              </tr>
            ))}
            {!data.lectures.length && <tr><td colSpan={3}>مفيش محاضرات في الفترة دي.</td></tr>}
          </tbody>
        </table>
      </article>

      <article className="rpt-sheet rpt-page">
        <h2 className="rpt-h2">الامتحانات</h2>
        <table className="rpt-table">
          <thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th></tr></thead>
          <tbody>
            {data.exams.map((e: any, i: number) => (
              <tr key={i}>
                <td>{e.title}</td><td>{fmt(e.date)}</td>
                <td className={e.taken ? (e.percent !== null && e.percent >= 50 ? "ok" : "miss") : "miss"}>
                  {e.taken ? e.grade : "ما دخلهوش"}
                </td>
              </tr>
            ))}
            {!data.exams.length && <tr><td colSpan={3}>مفيش امتحانات في الفترة دي.</td></tr>}
          </tbody>
        </table>
      </article>

      <article className="rpt-sheet rpt-page">
        <h2 className="rpt-h2">الواجبات</h2>
        <table className="rpt-table">
          <thead><tr><th>الواجب</th><th>التاريخ</th><th>الحالة</th><th>الدرجة</th></tr></thead>
          <tbody>
            {data.homework.map((h: any, i: number) => (
              <tr key={i}>
                <td>{h.title}</td><td>{fmt(h.date)}</td>
                <td className={h.submitted ? "ok" : "miss"}>{h.submitted ? "اتسلّم" : "مش مسلَّم"}</td>
                <td>{h.grade ?? "—"}</td>
              </tr>
            ))}
            {!data.homework.length && <tr><td colSpan={4}>مفيش واجبات في الفترة دي.</td></tr>}
          </tbody>
        </table>
      </article>

      <article className="rpt-sheet rpt-page">
        <h2 className="rpt-h2">الخلاصة</h2>
        <ul className="rpt-summary">
          <li><span>متأخر عن</span><b>{data.behind} محاضرة</b></li>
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
