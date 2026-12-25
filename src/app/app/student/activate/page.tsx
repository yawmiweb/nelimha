import Link from "next/link";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { CodeInput } from "@/components/CodeInput";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { countN, fmtDate } from "@/lib/format";
import { activateCodeAction } from "./actions";

/**
 * تفعيل كود السنتر: الطالب بيكتب الكود اللي خده من المدرس، فيدخل كورس على طول.
 * الصفحة بتقول له الكود شكله إيه، وبعد التفعيل بتوديه للكورس بزرار واحد،
 * وتحت بيشوف كل الكورسات اللي دخلها بكود ومعاها تاريخ التفعيل.
 */
export default async function ActivatePage({ searchParams }: {
  searchParams: Promise<{ done?: string; id?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/activate");
  const joined = all<any>(
    `SELECT c.title, c.id AS course_id, e.starts_at, u.full_name AS teacher_name
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN users u ON u.id = c.teacher_user_id
      WHERE e.student_user_id = ? AND e.source = 'center_code'
      ORDER BY e.created_at DESC LIMIT 30`, user.id
  );

  return (
    <div className="page stack gap-16">
      <PageHead title="فعّل كود السنتر" sub="اكتب الكود اللي واخده من المدرس، والكورس هيتضاف لحسابك على طول." />

      {sp.done ? (
        <div className="card card-pad code-done">
          <div className="stack gap-4">
            <span className="strong">تم التفعيل، اتضاف لك كورس «{sp.done}».</span>
            <span className="small muted">الكورس موجود في «كورساتي» من دلوقتي، وتقدر تبدأ من أول محاضرة.</span>
          </div>
          {sp.id ? <Link href={`/app/student/courses/${sp.id}`} className="btn btn-primary">ادخل الكورس</Link> : null}
        </div>
      ) : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <div className="activate-grid">
        <section className="card card-pad stack gap-14">
          <div className="stack gap-4">
            <h3 style={{ fontSize: "1.05rem" }}>عندك كود؟</h3>
            <p className="muted" style={{ fontSize: "0.95rem" }}>
              مثال: <span style={{ fontWeight: 700, letterSpacing: "0.5px" }}>NLM-9Q24-2D93</span>
            </p>
          </div>
          <form action={activateCodeAction} className="stack gap-12">
            <CodeInput />
            <div className="row"><SubmitButton className="btn btn-primary btn-lg">فعّل الكود</SubmitButton></div>
          </form>
        </section>

        <aside className="card card-pad stack gap-12">
          <h3 style={{ fontSize: "1rem" }}>الكود بيشتغل إزاي</h3>
          <ol className="code-steps">
            <li><span className="code-step-n">1</span><span>المدرس بيولّد كود بكام كرسي ويديه لك، مطبوع أو في رسالة.</span></li>
            <li><span className="code-step-n">2</span><span>تكتبه هنا مرة واحدة، والكورس بيتضاف لحسابك على طول.</span></li>
            <li><span className="code-step-n">3</span><span>كل كود له عدد كراسي محدّد ومدة صلاحية، فلو رفض الكود كلّم المدرس.</span></li>
          </ol>
        </aside>
      </div>

      <section className="card">
        <div className="card-head">
          <h3>كورسات دخلتها بكود</h3>
          <span className="xs muted">{joined.length ? countN(joined.length, "course") : "لسه فاضي"}</span>
        </div>
        <div className="card-body stack gap-8">
          {joined.length === 0 ? (
            <p className="small muted">لسه مفيش كورس اتفعّل بكود سنتر. أول ما تفعّل كود هتلاقيه هنا.</p>
          ) : joined.map((j) => (
            <div key={j.course_id} className="code-joined">
              <div className="stack gap-2">
                <Link href={`/app/student/courses/${j.course_id}`} className="strong">{j.title}</Link>
                <span className="xs muted">{j.teacher_name ? `${j.teacher_name} · ` : ""}اتفعّل {fmtDate(j.starts_at)}</span>
              </div>
              <Link href={`/app/student/courses/${j.course_id}`} className="btn btn-outline btn-sm">ادخل الكورس</Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
