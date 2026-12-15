import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { attemptDetail } from "@/lib/assessment";
import { get } from "@/lib/db";
import { ResultView } from "@/components/ResultView";

export default async function ParentResult({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const user = await requireRoles(["parent"], `/app/parent/results/${attemptId}`);
  const detail = attemptDetail(attemptId);
  if (!detail) notFound();
  const link = get<any>(`SELECT 1 AS ok FROM parent_student_links WHERE parent_user_id = ? AND student_user_id = ? AND status = 'active'`, user.id, detail.attempt.student_user_id);
  if (!link) notFound();
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHead title="نتيجة الطالب" sub={detail.assessment.title} actions={<Link href={`/app/parent/children/${detail.attempt.student_user_id}`} className="btn btn-outline btn-sm">ملف الطالب</Link>} />
      <ResultView detail={detail} viewer="parent" />
    </div>
  );
}
