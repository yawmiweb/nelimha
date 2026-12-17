import { notFound } from "next/navigation";
import { PageHead } from "@/components/ui";
import { CourseTree } from "@/components/CourseTree";
import { getCourseRow, requireRoles } from "@/lib/access";
import { courseNodes, lockCtxFor, lockedIds } from "@/lib/contentTree";

export default async function StudentCourseContent({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ open?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["student", "teacher", "teacher_team", "admin", "academy"], `/app/student/courses/${id}/content`);
  const course = getCourseRow(id);
  if (!course) notFound();
  const nodes = courseNodes(course.id).filter((n) => n.is_published !== 0);
  const ctx = lockCtxFor(user.id);
  const locked = [...lockedIds(nodes, ctx)];
  const initialOpen = String(sp.open ?? "").split(",").filter((x) => nodes.some((n) => n.id === x && n.kind === "folder"));
  return (
    <div className="page">
      <PageHead title={course.title} sub="محتوى الكورس" />
      <section className="card card-pad">
        <CourseTree courseId={course.id} nodes={nodes} canManage={false} locked={locked} done={[...ctx.completed]} initialOpen={initialOpen} />
      </section>
    </div>
  );
}
