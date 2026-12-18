import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { attemptDetail } from "@/lib/assessment";
import { get } from "@/lib/db";
import { ResultView } from "@/components/ResultView";
import { sharesProgress } from "@/lib/student";

export default async function ParentResult({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const user = await requireRoles(["parent"], `/app/parent/results/${attemptId}`);
  const detail = attemptDetail(attemptId);
  if (!detail) notFound();
  const link = get<any>(`SELECT 1 AS ok FROM parent_student_links WHERE parent_user_id = ? AND student_user_id = ? AND status = 'active'`, user.id, detail.attempt.student_user_id);
  if (!link) notFound();
  if (!sharesProgress(detail.attempt.student_user_id)) {
    return (
      <div className="page" style={{ maxWidth: 900 }}>
        <PageHead title="نتيجة الطالب" sub={detail.assessment.title} actions={<Link href="/app/parent" className="btn btn-outline btn-sm">رجوع</Link>} />
        <div className="card card-pad stack gap-8">
          <h3 style={{ margin: 0 }}>الطالب قافل مشاركة تقدّمه</h3>
          <p className="small muted" style={{ margin: 0 }}>النتيجة دي مش ظاهرة لأن الطالب اختار إن تقدّمه ما يتشاركش مع ولي الأمر من إعدادات الخصوصية.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="نتيجة الطالب" sub={detail.assessment.title} actions={<Link href={`/app/parent/children/${detail.attempt.student_user_id}`} className="btn btn-outline btn-sm">ملف الطالب</Link>} />
      <ResultView detail={detail} viewer="parent" />
    </div>
  );
}
