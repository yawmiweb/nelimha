import { notFound, redirect } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { canAccessCourseContent, coursePermissions, getAsset, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, evaluateRule, getRule } from "@/lib/content";
import { all, get } from "@/lib/db";
import { LectureView, type NavItem } from "@/components/LectureView";
import { lectureTree, type LNode } from "@/lib/nodes";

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
  // الملفات بتتفتح صفحة كاملة، مش لوحة جوه صفحة.
  if ((item.type === "pdf" || item.type === "analysis_file") && item.media_asset_id) {
    redirect(`/app/student/files/${item.media_asset_id}?from=${item.id}`);
  }

  const ctx = buildAccessContext(user.id, course.id);
  const rule = getRule(item.unlock_rule_id ?? section.unlock_rule_id);
  const res = evaluateRule(rule, ctx, item.unlock_rule_id ? "item" : "section", item.unlock_rule_id ? item.id : section.id);
  const payload = (() => { try { return JSON.parse(item.payload_json); } catch { return {}; } })();
  const chapters = all<any>(`SELECT * FROM video_chapters WHERE content_item_id = ? ORDER BY position`, item.id);
  const completion = get<any>(`SELECT * FROM content_completions WHERE user_id = ? AND content_item_id = ?`, user.id, item.id);

  const tree = lectureTree(lecture.id, user.id);
  const leaves: LNode[] = [];
  const walk = (nodes: LNode[]) => nodes.forEach((n) => (n.children?.length ? walk(n.children) : leaves.push(n)));
  walk(tree);
  const navItem = (n: LNode): NavItem => ({
    id: n.content_item_id ?? n.id,
    title: n.title,
    href: n.assessment_id ? `/app/student/assessments/${n.assessment_id}` : `/app/student/items/${n.content_item_id}`,
  });
  // القفل متحقق على السيرفر: فتح عنصر مقفول بالرابط المباشر بيترفض برسالة سببه،
  // مش مجرد شكل مقفول في الواجهة.
  const myNode = leaves.find((n) => n.content_item_id === item.id);
  if (myNode?.locked) {
    const why = myNode.reason ?? "العنصر ده مقفول لحد ما تخلّص اللي قبله";
    redirect(`/app/student/courses/${course.id}?error=${encodeURIComponent(`مش قادر تفتح «${item.title}»، ${why}`)}`);
  }
  const pos = leaves.findIndex((n) => n.content_item_id === item.id);
  const prev = pos > 0 ? navItem(leaves[pos - 1]) : null;
  const next = pos >= 0 && pos < leaves.length - 1 ? navItem(leaves[pos + 1]) : null;
  const ordered = all<any>(
    `SELECT l.id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? ORDER BY u.position, l.position, l.id`,
    course.id
  );
  const lectureNumber = Math.max(1, ordered.findIndex((r) => r.id === lecture.id) + 1);
  const doneCount = leaves.filter((n) => n.done).length;

  const watermark = `${String(user.full_name ?? "").split(" ")[0]} · ${user.phone ?? ""}`;
  const asset = item.media_asset_id ? getAsset(item.media_asset_id) : null;

  return (
    <div className="page">
      <Breadcrumb items={[{ label: "كورساتي", href: "/app/student/courses" }, { label: course.title, href: `/app/student/courses/${course.id}` }, { label: item.title ?? "المحاضرة" }]} />
      <LectureView
        item={item}
        course={course}
        lecture={lecture}
        lectureNumber={lectureNumber}
        section={section}
        payload={payload}
        chapters={chapters}
        completion={completion}
        locked={!!res.locked}
        reasons={res.reasons ?? []}
        prev={prev}
        next={next}
        tree={tree}
        doneCount={doneCount}
        totalCount={leaves.length}
        watermark={watermark}
        courseHref={`/app/student/courses/${course.id}`}
        pages={asset?.page_count ?? undefined}
      />
    </div>
  );
}
