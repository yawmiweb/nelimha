import { notFound, redirect } from "next/navigation";
import { PageHead } from "@/components/ui";
import { CourseTree } from "@/components/CourseTree";
import { getCourseRow, requireRoles } from "@/lib/access";
import { courseNodes } from "@/lib/contentTree";

export default async function StudentCourseContent({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ folder?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["student", "teacher", "teacher_team", "admin", "academy"], `/app/student/courses/${id}/content`);
  const course = getCourseRow(id);
  if (!course) notFound();
  void user;
  const nodes = courseNodes(course.id).filter((n) => n.is_published !== 0);
  const folderId = sp.folder && nodes.some((n) => n.id === sp.folder && n.kind === "folder") ? sp.folder : null;
  return (
    <div className="page">
      <PageHead title={course.title} sub="محتوى الكورس" />
      <section className="card card-pad">
        <CourseTree courseId={course.id} nodes={nodes} folderId={folderId} basePath={`/app/student/courses/${course.id}/content`} canManage={false} />
      </section>
    </div>
  );
}
