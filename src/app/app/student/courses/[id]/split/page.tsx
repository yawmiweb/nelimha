import { notFound, redirect } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { canAccessCourseContent, getAsset, getCourseRow, requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { lectureTree, type LNode } from "@/lib/nodes";
import { detectSource } from "@/lib/playerSource";
import { notesFor } from "@/lib/pdf-notes";
import { SplitStudy, type SplitOption, type SplitPane } from "@/components/SplitStudy";

/**
 * الشاشة المقسومة: فيديو وملف جانب بعض في نفس الصفحة.
 *
 * الفكرة إن الطالب يشرح من الفيديو ويكتب على الملزمة في نفس اللحظة، فالشاشتين
 * بيتقاسموا الصفحة، كل واحدة بتتوسّع وتسيب التانية، والملف هو نفسه عارض PDF
 * بالقلم والتظليل (التعليقات محفوظة على حسابه زي أي صفحة تانية).
 *
 * الفيديو بيفضل شغال بنفس تتبّع التقدم (نفس المشغّل ونفس حفظ المكان)،
 * والموبايل بيقلب لتبويبين واحد في المرة لأن شاشتين جنب بعض على 390 مش معقول.
 */
const SPLIT_TYPES = ["video_youtube", "video_file", "pdf", "analysis_file"];

const TYPE_LABEL: Record<string, string> = {
  video_youtube: "فيديو",
  video_file: "فيديو",
  pdf: "ملف PDF",
  analysis_file: "ملف تحليل",
};

export default async function SplitPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/courses/${id}/split`);
  const course = getCourseRow(id);
  if (!course) notFound();
  if (!canAccessCourseContent(user, course)) redirect(`/app/student/subscribe/${id}`);

  const rows = all<any>(
    `SELECT ci.*, l.id AS lecture_id, l.title AS lecture_title, l.position AS lecture_pos, u.position AS unit_pos
       FROM content_items ci
       JOIN lecture_sections ls ON ls.id = ci.section_id
       JOIN lectures l ON l.id = ls.lecture_id
       JOIN course_units u ON u.id = l.unit_id
      WHERE u.course_id = ? AND ci.type IN (${SPLIT_TYPES.map(() => "?").join(",")})
      ORDER BY u.position, l.position, ci.position, ci.created_at`,
    id, ...SPLIT_TYPES
  );

  // العناصر المقفولة بتتعلّم مقفولة في القايمة بدل ما تختفي، عشان الطالب يعرف سببها.
  const lockedIds = new Set<string>();
  const lectureIds = Array.from(new Set(rows.map((r) => String(r.lecture_id))));
  for (const lid of lectureIds) {
    const leaves: LNode[] = [];
    const walk = (nodes: LNode[]) => nodes.forEach((n) => (n.children?.length ? walk(n.children) : leaves.push(n)));
    walk(lectureTree(lid, user.id));
    leaves.filter((n) => n.locked && n.content_item_id).forEach((n) => lockedIds.add(String(n.content_item_id)));
  }

  const options: SplitOption[] = rows.map((r) => ({
    id: String(r.id),
    title: String(r.title ?? "بدون عنوان"),
    kind: SPLIT_TYPES.includes(r.type) && (r.type === "pdf" || r.type === "analysis_file") ? "pdf" : "video",
    typeLabel: TYPE_LABEL[r.type] ?? "عنصر",
    lecture: String(r.lecture_title ?? ""),
    locked: lockedIds.has(String(r.id)),
  }));

  const videos = options.filter((o) => o.kind === "video" && !o.locked);
  const files = options.filter((o) => o.kind === "pdf" && !o.locked);

  const pick = (wanted: string | undefined, fallback?: SplitOption) =>
    options.find((o) => o.id === wanted && !o.locked) ?? fallback ?? null;
  const aOpt = pick(sp.a, videos[0] ?? files[0]);
  const bOpt = pick(sp.b, files[0] === aOpt ? files[1] ?? videos.find((v) => v.id !== aOpt?.id) : files[0]);

  const pane = (opt: SplitOption | null): SplitPane => {
    if (!opt) return { kind: "none" };
    const row = rows.find((r) => String(r.id) === opt.id);
    if (!row) return { kind: "none" };
    const payload = (() => { try { return JSON.parse(row.payload_json ?? "{}"); } catch { return {}; } })();
    if (opt.kind === "video") {
      const completion = get<any>(`SELECT position_sec FROM content_completions WHERE user_id = ? AND content_item_id = ?`, user.id, opt.id);
      const chapters = all<any>(`SELECT title, start_sec FROM video_chapters WHERE content_item_id = ? ORDER BY position`, opt.id);
      return {
        kind: "video",
        itemId: opt.id,
        title: opt.title,
        source: row.type === "video_youtube"
          ? (payload.video_id ? { kind: "youtube" as const, videoId: String(payload.video_id) } : detectSource({ url: payload.url }))
          : detectSource({ url: payload.url ? String(payload.url) : null, fileSrc: row.media_asset_id ? `/api/files/${row.media_asset_id}` : null }),
        startAt: Number(completion?.position_sec ?? 0) || 0,
        chapters: chapters.map((c: any) => ({ title: String(c.title), startSec: Number(c.start_sec) })),
        durationHint: Number(row.duration_sec ?? 0) || 0,
      };
    }
    const assetId = row.media_asset_id ? String(row.media_asset_id) : null;
    const asset = assetId ? getAsset(assetId) : null;
    return {
      kind: "pdf",
      itemId: opt.id,
      title: opt.title,
      assetId,
      pageCount: asset?.page_count ?? null,
      notes: assetId ? notesFor(user.id, assetId) : [],
    };
  };

  return (
    <div className="page">
      <Breadcrumb items={[
        { label: "كورساتي", href: "/app/student/courses" },
        { label: course.title, href: `/app/student/courses/${course.id}` },
        { label: "الشاشة المقسومة" },
      ]} />
      <SplitStudy
        courseId={String(course.id)}
        courseTitle={String(course.title ?? "")}
        options={options}
        initialA={aOpt?.id ?? ""}
        initialB={bOpt?.id ?? ""}
        paneA={pane(aOpt)}
        paneB={pane(bOpt)}
        hasVideo={videos.length > 0}
        hasFile={files.length > 0}
        skin={(course.player_skin as any) ?? "default"}
      />
    </div>
  );
}
