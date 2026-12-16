import { notFound, redirect } from "next/navigation";
import { canAccessCourseContent, coursePermissions, getAsset, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, evaluateRule, getRule } from "@/lib/content";
import { all, get } from "@/lib/db";
import { LectureView } from "@/components/LectureView";

export type LecturePart = { key: string; title: string; items: { id: string; title: string; type: string; done: boolean }[] };

function partKeyOf(sectionTitle: string) {
  if (/امتحان|اختبار/.test(sectionTitle)) return "exam";
  if (/حل|تطبيق|تمارين|واجب/.test(sectionTitle)) return "solve";
  return "explain";
}

export default async function StudentItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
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

  const rows = all<any>(
    `SELECT ci.id, ci.title, ci.type, ls.title AS section_title, ls.position AS section_pos,
       (SELECT COUNT(*) FROM content_completions cc WHERE cc.user_id = ? AND cc.content_item_id = ci.id) AS done
     FROM content_items ci JOIN lecture_sections ls ON ls.id = ci.section_id
     WHERE ls.lecture_id = ? AND ls.is_visible = 1 AND ci.is_visible = 1
     ORDER BY ls.position, ci.position`, user.id, lecture.id
  );
  const flat = rows.map((r) => ({ id: r.id, title: r.title, type: r.type, done: !!r.done, part: partKeyOf(String(r.section_title ?? "")) }));
  const parts: LecturePart[] = [
    { key: "explain", title: "الشرح", items: flat.filter((r) => r.part === "explain") },
    { key: "solve", title: "الحل", items: flat.filter((r) => r.part === "solve") },
    { key: "exam", title: "الامتحان", items: flat.filter((r) => r.part === "exam") },
  ];
  const activePart = sp.part && parts.some((p) => p.key === sp.part) ? sp.part : (flat.find((r) => r.id === item.id)?.part ?? "explain");
  const activeItems = parts.find((p) => p.key === activePart)?.items ?? [];
  const siblings = activeItems.map((r) => ({ id: r.id, title: r.title, type: r.type, done: r.done }));
  const examItems = parts.find((p) => p.key === "exam")?.items ?? [];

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
        parts={parts}
        activePart={activePart}
        examItems={examItems}
        emptyPart={activeItems.length === 0}
        watermark={watermark}
        courseHref={`/app/student/courses/${course.id}`}
        pages={asset?.page_count ?? undefined}
      />
    </div>
  );
}
