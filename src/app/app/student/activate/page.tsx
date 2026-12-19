import Link from "next/link";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { activateCodeAction } from "./actions";

/**
 * تفعيل كود السنتر: الطالب بيكتب الكود اللي خده من المدرس، فيدخل كورس على طول.
 * وبيشوف تحت الكورسات اللي دخلت بكود، مع التاريخ، عشان يعرف هو فين.
 */
export default async function ActivatePage({ searchParams }: {
  searchParams: Promise<{ done?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/activate");
  const joined = all<any>(
    `SELECT c.title, c.id AS course_id, e.starts_at FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.student_user_id = ? AND e.source = 'center_code' ORDER BY e.created_at DESC LIMIT 30`, user.id
  );

  return (
    <div className="page stack gap-16" style={{ maxWidth: 720 }}>
      <PageHead title="فعّل كود السنتر" sub="اكتب الكود اللي واخده من المدرس، والكورس هيتضاف لحسابك على طول." />
      {sp.done ? <Alert tone="success">تم التفعيل — اتضاف لك كورس «{sp.done}».</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section className="card card-pad">
        <form action={activateCodeAction} className="stack gap-10">
          <label className="field">
            <span className="label">كود السنتر</span>
            <input className="input" name="code" dir="ltr" placeholder="NLM-XXXX-XXXX" required autoComplete="off" style={{ letterSpacing: "0.12em", textAlign: "center", fontWeight: 700 }} />
            <span className="field-hint">الكود بيستخدم مرة واحدة، وكل كود له عدد كراسي محدّد من المدرس.</span>
          </label>
          <div><SubmitButton className="btn btn-primary">فعّل الكود</SubmitButton></div>
        </form>
      </section>

      <section className="card">
        <div className="card-head"><h3>كورسات دخلتها بكود</h3></div>
        <div className="card-body stack gap-8">
          {joined.length === 0 ? <p className="small muted">لسه مفيش كورس اتفعّل بكود سنتر.</p> : joined.map((j) => (
            <div key={j.course_id} className="row between wrap gap-8 soft-panel" style={{ padding: "10px 12px" }}>
              <Link href={`/app/student/courses/${j.course_id}`} className="strong">{j.title}</Link>
              <span className="xs muted">اتفعّل {fmtDate(j.starts_at)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
