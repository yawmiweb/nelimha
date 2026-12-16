import { notFound } from "next/navigation";
import { get } from "@/lib/db";
import { reportData } from "@/lib/wa-campaign";
import { BookOpen, CheckCircle2, Circle, GraduationCap, ClipboardList, Sparkles } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "تقرير الطالب | نِلِمّها" };

export default async function ReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = get<any>(`SELECT * FROM wa_report_tokens WHERE token = ?`, token);
  if (!row) notFound();
  const data = reportData(row.student_user_id, row.course_id);
  if (!data) notFound();
  const note = row.note || data.note;
  const today = new Date().toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  return (
    <main className="rpt" dir="rtl">
      <div className="rpt-tools">
        <PrintButton />
      </div>
      <article className="rpt-sheet">
        <header className="rpt-head">
          <div>
            <span className="rpt-brand">نِلِمّها</span>
            <h1>تقرير متابعة الطالب</h1>
            <p className="rpt-sub">{data.course.title} · {today}</p>
          </div>
          <div className="rpt-who">
            <strong>{data.student.full_name}</strong>
            {data.guardian && <span className="small muted">ولي الأمر: {data.guardian.full_name}</span>}
          </div>
        </header>

        <section className="rpt-stats">
          <div className="rpt-stat"><BookOpen size={16} /><b>{data.watched} / {data.total}</b><span>محاضرات اتفرج عليها</span></div>
          <div className="rpt-stat"><ClipboardList size={16} /><b>{data.missingHw}</b><span>واجب مش مسلَّم</span></div>
          <div className="rpt-stat"><GraduationCap size={16} /><b>{data.avg !== null ? `${data.avg}٪` : "—"}</b><span>مستوى آخر امتحان</span></div>
          <div className="rpt-stat"><CheckCircle2 size={16} /><b>{data.behind}</b><span>محاضرات متأخر عنها</span></div>
        </section>

        <section className="rpt-sec">
          <h2>المحاضرات</h2>
          <ul className="rpt-list">
            {data.lectures.map((l: any, i: number) => (
              <li key={l.id} className={l.watched ? "ok" : ""}>
                {l.watched ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                <span className="rpt-lname">{l.title}</span>
                <span className="rpt-lgrade">{l.grade ? `امتحان: ${l.grade}` : "لسه مفيش امتحان"}</span>
              </li>
            ))}
            {!data.lectures.length && <li>لسه مفيش محاضرات منشورة في الكورس.</li>}
          </ul>
        </section>

        <section className="rpt-sec">
          <h2>الواجبات</h2>
          <ul className="rpt-list">
            {data.homework.map((h: any) => (
              <li key={h.title} className={h.score !== null ? "ok" : ""}>
                {h.score !== null ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                <span className="rpt-lname">{h.title}</span>
                <span className="rpt-lgrade">{h.score !== null ? `${Math.round(h.score)} من ${Math.round(h.max_score)}` : "مش مسلَّم"}</span>
              </li>
            ))}
            {!data.homework.length && <li>مفيش واجبات مطلوبة لحد الآن.</li>}
          </ul>
        </section>

        <section className="rpt-sec rpt-note">
          <h2><Sparkles size={16} /> الخلاصة والنصيحة</h2>
          <p>{note}</p>
        </section>

        <footer className="rpt-foot">
          <span>التقرير ده متولّد من بيانات الطالب على منصة نِلِمّها.</span>
          <span>{data.course.title}</span>
        </footer>
      </article>
    </main>
  );
}
