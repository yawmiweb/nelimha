import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, PageHead } from "@/components/ui";
import { CourseTree } from "@/components/CourseTree";
import { coursePermissions, getCourseRow, requireRoles } from "@/lib/access";
import { courseNodes } from "@/lib/contentTree";

export default async function CourseContentPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ folder?: string; saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], `/app/teacher/courses/${id}/content`);
  const course = getCourseRow(id);
  if (!course) notFound();
  if (!coursePermissions(user, course).canManage) redirect(`/app/teacher/courses/${id}`);
  const nodes = courseNodes(course.id);
  const folderId = sp.folder && nodes.some((n) => n.id === sp.folder && n.kind === "folder") ? sp.folder : null;

  return (
    <div className="page">
      <PageHead
        title={course.title}
        sub="محتوى الكورس — مجلدات وعناصر جوه بعضها"
        actions={
          <>
            <Link href={`/app/teacher/courses/${course.id}`} className="btn btn-ghost btn-sm">إعدادات الكورس</Link>
            <Link href={`/app/student/courses/${course.id}/content`} className="btn btn-secondary btn-sm">معاينة كطالب</Link>
          </>
        }
      />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <section className="card card-pad">
        <CourseTree courseId={course.id} nodes={nodes} folderId={folderId} basePath={`/app/teacher/courses/${course.id}/content`} canManage />
      </section>
    </div>
  );
}
