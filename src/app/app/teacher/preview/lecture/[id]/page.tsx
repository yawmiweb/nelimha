import { notFound } from "next/navigation";
import { getAsset, requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { LectureView, type NavItem } from "@/components/LectureView";
import { lectureTree, type LNode } from "@/lib/nodes";
import { PreviewBar } from "@/components/PreviewBar";

export default async function PreviewLecture({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireTeacherArea(`/app/teacher/preview/lecture/${id}`, ["teacher", "teacher_team", "academy", "admin"]);
  const item = get<any>(`SELECT * FROM content_items WHERE id = ?`, id);
  if (!item) notFound();
  const section = get<any>(`SELECT * FROM lecture_sections WHERE id = ?`, item.section_id);
  const lecture = get<any>(`SELECT * FROM lectures WHERE id = ?`, section.lecture_id);
  const unit = get<any>(`SELECT * FROM course_units WHERE id = ?`, lecture.unit_id);
  const course = get<any>(`SELECT * FROM courses WHERE id = ?`, unit.course_id);
  if (!course) notFound();
  if (course.teacher_user_id !== user.id && user.primary_role !== "admin") notFound();
  const payload = (() => { try { return JSON.parse(item.payload_json); } catch { return {}; } })();
  const chapters = all<any>(`SELECT * FROM video_chapters WHERE content_item_id = ? ORDER BY position`, item.id);
  const tree = lectureTree(lecture.id, null);
  const leaves: LNode[] = [];
  const walk = (nodes: LNode[]) => nodes.forEach((n) => (n.children?.length ? walk(n.children) : leaves.push(n)));
  walk(tree);
  const navItem = (n: LNode): NavItem => ({
    id: n.content_item_id ?? n.id,
    title: n.title,
    href: n.assessment_id ? `/app/student/assessments/${n.assessment_id}` : `/app/student/items/${n.content_item_id}`,
  });
  const pos = leaves.findIndex((n) => n.content_item_id === item.id);
  const prev = pos > 0 ? navItem(leaves[pos - 1]) : null;
  const next = pos >= 0 && pos < leaves.length - 1 ? navItem(leaves[pos + 1]) : null;
  const ordered = all<any>(
    `SELECT l.id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? ORDER BY u.position, l.position, l.id`,
    course.id
  );
  const lectureNumber = Math.max(1, ordered.findIndex((r) => r.id === lecture.id) + 1);
  const asset = item.media_asset_id ? getAsset(item.media_asset_id) : null;
  return (
    <>
      <PreviewBar label={`معاينة: ${item.title}`} exitHref={`/app/teacher/lectures/${lecture.id}`} />
      <div className="page">
        <LectureView
          item={item}
          course={course}
          lecture={lecture}
          section={section}
          payload={payload}
          chapters={chapters}
          completion={null}
          locked={false}
          reasons={[]}
          lectureNumber={lectureNumber}
          prev={prev}
          next={next}
          tree={tree}
          doneCount={leaves.filter((n) => n.done).length}
          totalCount={leaves.length}
          watermark={`معاينة · ${user.full_name}`}
          preview
          courseHref={`/app/teacher/preview/course/${course.id}`}
          pages={asset?.page_count ?? undefined}
        />
      </div>
    </>
  );
}
