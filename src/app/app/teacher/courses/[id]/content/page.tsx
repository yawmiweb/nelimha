import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, PageHead } from "@/components/ui";
import { CourseTree } from "@/components/CourseTree";
import { storageReady } from "@/lib/storage";
import { coursePermissions, getCourseRow, requireRoles } from "@/lib/access";
import { courseNodes, lockCtxFor, lockedIds } from "@/lib/contentTree";

export default async function CourseContentPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ open?: string; saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], `/app/teacher/courses/${id}/content`);
  const course = getCourseRow(id);
  if (!course) notFound();
  if (!coursePermissions(user, course).canManage) redirect(`/app/teacher/courses/${id}`);
  const nodes = courseNodes(course.id);
  const ctx = lockCtxFor(user.id);
  const locked = [...lockedIds(nodes, ctx)];
  const initialOpen = String(sp.open ?? "").split(",").filter((x) => nodes.some((n) => n.id === x && n.kind === "folder"));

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
        <CourseTree courseId={course.id} nodes={nodes} canManage locked={locked} done={[...ctx.completed]} initialOpen={initialOpen} directUpload={storageReady()} />
      </section>
    </div>
  );
}
