import { notFound } from "next/navigation";
import { getAsset, requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { LectureView } from "@/components/LectureView";
import { PreviewBar } from "@/components/PreviewBar";

export default async function PreviewLecture({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRoles(["teacher", "teacher_team", "academy", "admin"], `/app/teacher/preview/lecture/${id}`);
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
  const siblings = all<any>(
    `SELECT ci.id, ci.title, ci.type, 0 AS done FROM content_items ci
     JOIN lecture_sections ls ON ls.id = ci.section_id WHERE ls.lecture_id = ? AND ci.is_visible = 1
     ORDER BY ls.position, ci.position`, lecture.id
  );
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
          siblings={siblings}
          watermark={`معاينة · ${user.full_name}`}
          preview
          courseHref={`/app/teacher/preview/course/${course.id}`}
          pages={asset?.page_count ?? undefined}
        />
      </div>
    </>
  );
}
