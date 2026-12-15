import { notFound, redirect } from "next/navigation";
import { canAccessCourseContent, coursePermissions, getAsset, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, evaluateRule, getRule } from "@/lib/content";
import { all, get } from "@/lib/db";
import { LectureView } from "@/components/LectureView";

export default async function StudentItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/student/items/${id}`);
  const item = get<any>(`SELECT * FROM content_items WHERE id = ?`, id);
  if (!item) notFound();
  const section = get<any>(`SELECT * FROM lecture_sections WHERE id = ?`, item.section_id);
  const lecture = get<any>(`SELECT * FROM lectures WHERE id = ?`, section.lecture_id);
  const unit = get<any>(`SELECT * FROM course_units WHERE id = ?`, lecture.unit_id);
  const course = getCourseRow(unit.course_id);
  if (!course) notFound();
  if (coursePermissions(user, course).canManage) redirect(`/app/teacher/preview/lecture/${item.id}`);
  if (!canAccessCourseContent(user, course)) redirect(`/app/student/subscribe/${course.id}`);
  if (item.type === "assessment" && item.assessment_id) redirect(`/app/student/assessments/${item.assessment_id}`);

  const ctx = buildAccessContext(user.id, course.id);
  const rule = getRule(item.unlock_rule_id ?? section.unlock_rule_id);
  const res = evaluateRule(rule, ctx, item.unlock_rule_id ? "item" : "section", item.unlock_rule_id ? item.id : section.id);
  const payload = (() => { try { return JSON.parse(item.payload_json); } catch { return {}; } })();
  const chapters = all<any>(`SELECT * FROM video_chapters WHERE content_item_id = ? ORDER BY position`, item.id);
  const completion = get<any>(`SELECT * FROM content_completions WHERE user_id = ? AND content_item_id = ?`, user.id, item.id);
  const siblings = all<any>(
    `SELECT ci.id, ci.title, ci.type,
       (SELECT COUNT(*) FROM content_completions cc WHERE cc.user_id = ? AND cc.content_item_id = ci.id) AS done
     FROM content_items ci JOIN lecture_sections ls ON ls.id = ci.section_id
     WHERE ls.lecture_id = ? AND ci.is_visible = 1 ORDER BY ls.position, ci.position`, user.id, lecture.id
  ).map((r) => ({ ...r, done: !!r.done }));
  const watermark = `${user.full_name} · ${user.phone ?? ""}`;
  const asset = item.media_asset_id ? getAsset(item.media_asset_id) : null;

  return (
    <div className="page">
      <LectureView
        item={item}
        course={course}
        lecture={lecture}
        section={section}
        payload={payload}
        chapters={chapters}
        completion={completion}
        locked={!!res.locked}
        reasons={res.reasons ?? []}
        siblings={siblings}
        watermark={watermark}
        courseHref={`/app/student/courses/${course.id}`}
        pages={asset?.page_count ?? undefined}
      />
    </div>
  );
}
