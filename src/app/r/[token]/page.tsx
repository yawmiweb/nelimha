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

function Row({ cells, head, wide }: { cells: { k: string; v: React.ReactNode; cls?: string }[]; head?: boolean; wide?: number }) {
  return (
    <div className={`rpt-row${head ? " head" : ""}`} style={wide ? { gridTemplateColumns: `repeat(${wide}, 1fr)` } : undefined}>
      {cells.map((c, i) => (
        <div key={i} className={`rpt-cell${c.cls ? " " + c.cls : ""}`}>
          <span className="k">{c.k}</span>
          <span className="v">{c.v}</span>
        </div>
      ))}
    </div>
  );
}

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
        <div className="rpt-rows">
          <Row head wide={3} cells={[{ k: "المحاضرة", v: "المحاضرة" }, { k: "التاريخ", v: "التاريخ" }, { k: "الحالة", v: "الحالة" }]} />
          {data.lectures.map((l: any) => (
            <Row key={l.id} wide={3} cells={[
              { k: "المحاضرة", v: l.title },
              { k: "التاريخ", v: fmt(l.date) },
              { k: "الحالة", v: l.watched ? "اتفرج عليها" : "ما اتفرجش", cls: l.watched ? "ok" : "miss" },
            ]} />
          ))}
          {!data.lectures.length && <div className="rpt-row"><div className="rpt-cell">مفيش محاضرات في الفترة دي.</div></div>}
        </div>
      </article>

      <article className="rpt-sheet rpt-page">
        <h2 className="rpt-h2">الامتحانات</h2>
        <div className="rpt-rows">
          <Row head wide={3} cells={[{ k: "الامتحان", v: "الامتحان" }, { k: "التاريخ", v: "التاريخ" }, { k: "الدرجة", v: "الدرجة" }]} />
          {data.exams.map((e: any, i: number) => (
            <Row key={i} wide={3} cells={[
              { k: "الامتحان", v: e.title },
              { k: "التاريخ", v: fmt(e.date) },
              { k: "الدرجة", v: e.taken ? e.grade : "ما دخلهوش", cls: e.taken ? ((e.percent ?? 0) >= 50 ? "ok" : "miss") : "miss" },
            ]} />
          ))}
          {!data.exams.length && <div className="rpt-row"><div className="rpt-cell">مفيش امتحانات في الفترة دي.</div></div>}
        </div>
      </article>

      <article className="rpt-sheet rpt-page">
        <h2 className="rpt-h2">الواجبات</h2>
        <div className="rpt-rows">
          <Row head wide={4} cells={[{ k: "الواجب", v: "الواجب" }, { k: "التاريخ", v: "التاريخ" }, { k: "الحالة", v: "الحالة" }, { k: "الدرجة", v: "الدرجة" }]} />
          {data.homework.map((h: any, i: number) => (
            <Row key={i} wide={4} cells={[
              { k: "الواجب", v: h.title },
              { k: "التاريخ", v: fmt(h.date) },
              { k: "الحالة", v: h.submitted ? "اتسلّم" : "مش مسلَّم", cls: h.submitted ? "ok" : "miss" },
              { k: "الدرجة", v: h.grade ?? "—" },
            ]} />
          ))}
          {!data.homework.length && <div className="rpt-row"><div className="rpt-cell">مفيش واجبات في الفترة دي.</div></div>}
        </div>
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
