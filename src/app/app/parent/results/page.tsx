import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { childrenOf } from "@/lib/parent-links";
import { sharesProgress } from "@/lib/student";
import { fmtDateTime } from "@/lib/format";
import { ClipboardList } from "@/components/icons";

/** كل نتائج الأبناء، الصفحة اللي كانت بتفتح 404 قبل كده. */
export default async function ParentResultsPage() {
  const user = await requireRoles(["parent"], "/app/parent/results");
  const { granted } = childrenOf(user.id);
  const rows = granted.flatMap((l) => {
    if (!sharesProgress(l.student_user_id)) return [];
    return all<any>(
      `SELECT at.id, at.score, at.max_score, at.submitted_at, a.title, c.title AS course_title, u.full_name
         FROM assessment_attempts at
         JOIN assessments a ON a.id = at.assessment_id
         JOIN courses c ON c.id = a.course_id
         JOIN users u ON u.id = at.student_user_id
        WHERE at.student_user_id = ? AND at.status <> 'in_progress'
        ORDER BY at.submitted_at DESC LIMIT 50`, l.student_user_id
    );
  }).sort((a: any, b: any) => String(b.submitted_at ?? "").localeCompare(String(a.submitted_at ?? "")));

  return (
    <div className="page">
      <PageHead title="النتائج" sub="كل امتحان وواجب اتسلّم، ومعاه درجة الطالب" actions={<Link href="/app/parent" className="btn btn-outline btn-sm">رجوع</Link>} />
      {rows.length === 0 ? (
        <div className="card">
          <Empty
            title="مفيش نتائج لسه"
            hint={granted.length ? "أول ما الطالب يسلّم امتحان أو واجب، النتيجة هتظهر هنا." : "اربط حساب ابنك الأول عشان تشوف نتايجه."}
            icon={<ClipboardList size={20} />}
            action={<Link href="/app/parent/link" className="btn btn-primary btn-sm">ربط طالب</Link>}
          />
        </div>
      ) : (
        <div className="stack gap-8">
          {rows.map((r: any) => (
            <Link key={r.id} href={`/app/parent/results/${r.id}`} className="card card-pad row between wrap gap-8 hoverable">
              <span className="stack gap-2">
                <span className="small strong">{r.title}</span>
                <span className="xs muted">{r.full_name} · {r.course_title} · {fmtDateTime(r.submitted_at)}</span>
              </span>
              <span className="badge">{r.max_score ? `${Math.round(Number(r.score ?? 0))} / ${Math.round(Number(r.max_score))}` : "قيد التصحيح"}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
