import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, Play } from "lucide-react";
import { PdfViewer } from "@/components/PdfViewer";
import { Protected } from "@/components/Protect";
import { WatchPlayer } from "@/components/WatchPlayer";
import { PlatformPlayer } from "@/components/PlatformPlayer";
import { detectSource } from "@/lib/playerSource";
import { SubmitButton } from "@/components/SubmitButton";
import { getCourseRow, requireUser } from "@/lib/access";
import { KIND_LABEL } from "@/lib/contentTreeShared";
import { courseNodes, nodeById, pathTo, lockCtxFor, lockedIds, leavesUnder, nodePosition, isGate, lockReason } from "@/lib/contentTree";
import { ar } from "@/lib/format";
import { leafHref } from "@/lib/contentTreeShared";
import { markNodeCompleteAction } from "../../../../actions";

function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

export default async function StudentNodePage({ params, searchParams }: {
  params: Promise<{ id: string; nodeId: string }>;
  searchParams: Promise<{ play?: string }>;
}) {
  const { id, nodeId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/courses/${id}/node/${nodeId}`);
  const course = getCourseRow(id);
  if (!course) notFound();
  const nodes = courseNodes(course.id).filter((n) => n.is_published !== 0);
  const node = nodeById(nodes, nodeId);
  if (!node) notFound();
  const ctx = lockCtxFor(user.id);
  const locked = lockedIds(nodes, ctx);
  const isLocked = locked.has(node.id);
  const done = ctx.completed.has(node.id);
  const trail = pathTo(nodes, node.parent_id);
  const chain = trail.map((t) => t.id).join(",");
  const back = `/app/student/courses/${course.id}/content${chain ? `?open=${chain}` : ""}`;
  const here = `/app/student/courses/${course.id}/node/${node.id}`;
  let payload: any = {};
  try { payload = JSON.parse(node.payload_json ?? "{}"); } catch { payload = {}; }
  const autoplay = sp.play === "1";
  const watermark = `${String((user as any).full_name ?? "").split(" ")[0]} · ${(user as any).phone ?? ""}`;
  const startAt = nodePosition(user.id, node.id);
  const siblings = leavesUnder(nodes, node.parent_id);
  const pos = siblings.findIndex((x) => x.id === node.id);
  const nextNode = siblings.slice(pos + 1).find((x) => !locked.has(x.id)) ?? null;
  const doneCount = siblings.filter((x) => ctx.completed.has(x.id) || (isGate(x) && !!x.assessment_id && ctx.submitted.has(x.assessment_id))).length;
  const folderName = trail.length ? trail[trail.length - 1].title : "الكورس";

  return (
    <div className="page">
      <div className="watch-head">
        <div className="watch-brand">مشغّل نلمها</div>
        <h1 className="watch-title">{node.title}</h1>
        <p className="watch-sub">
          {course.title}
          {trail.length ? ` · ${trail.map((t) => t.title).join(" › ")}` : ""}
        </p>
        <div className="watch-back-row">
          <Link href={back} className="btn btn-outline btn-sm watch-back">
            <ArrowRight size={15} aria-hidden /> العودة للكورس
          </Link>
        </div>
      </div>

      {!isLocked && node.kind === "video" ? (
        <div className="watch-progress">
          <div className="watch-progress-line">
            <span className="watch-progress-label">العناصر اللي خلصتها في «{folderName}»</span>
            <span className="watch-progress-count">{ar(doneCount)} من {ar(siblings.length)}</span>
          </div>
          <div className="watch-progress-bar"><span style={{ width: `${siblings.length ? Math.round((doneCount / siblings.length) * 100) : 0}%` }} /></div>
        </div>
      ) : null}

      {isLocked ? (
        <section className="watch-card stack gap-12">
          <div className="row gap-8 strong"><Lock size={16} aria-hidden /> العنصر ده مقفول</div>
          <p className="small muted">{lockReason(nodes, node, ctx) ?? "خلّص العنصر اللي قبله ويفتح لوحده."}</p>
          <Link href={back} className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }}>العودة للكورس</Link>
        </section>
      ) : (
        <>
          <section className="watch-stage">
            {node.kind === "video" ? (
              (() => {
                const src = detectSource({
                  url: payload.url ? String(payload.url) : null,
                  fileSrc: node.media_asset_id ? `/api/files/${node.media_asset_id}` : null,
                });
                // مشغّل المنصة: نفس الواجهة فوق أي مصدر (يوتيوب رسمي أو ملف عندنا).
                return (
                  <Protected watermark="" label="الفيديو محمي" note={false}>
                    <PlatformPlayer
                      source={src}
                      title={node.title}
                      startAt={startAt}
                      courseId={course.id}
                      nodeId={node.id}
                      durationHint={0}
                      layout={((course as any).player_layout as any) ?? "clean"}
                      playlist={siblings.map((x) => ({
                        id: x.id,
                        title: x.title,
                        href: `/app/student/courses/${course.id}/node/${x.id}`,
                        active: x.id === node.id,
                        locked: locked.has(x.id),
                        done: ctx.completed.has(x.id),
                      }))}
                    />
                  </Protected>
                );
              })()
            ) : null}
            {node.kind === "file" ? (
              node.media_asset_id
                ? <Protected watermark={watermark} label="الملف محمي"><PdfViewer assetId={node.media_asset_id} title={node.title} pages={node.page_count} /></Protected>
                : <p className="small muted">الملف لسه ما اترفعش.</p>
            ) : null}
            {node.kind === "text" ? (
              <div className="watch-card"><p className="body-text">{String(payload.body ?? "") || "لسه مفيش نص."}</p></div>
            ) : null}
          </section>

          <section className="watch-card">
            <div className="watch-card-head">
              <span className="badge badge-success">{done ? "خلصته" : "متاح"}</span>
              <h2 className="watch-card-title">{node.title}</h2>
              <p className="watch-card-sub">
                {KIND_LABEL[node.kind] ?? "عنصر"}
                {trail.length ? ` · ${trail[trail.length - 1].title}` : ""}
                {node.original_name ? ` · ${node.original_name}` : ""}
              </p>
            </div>
            {nextNode ? (
              <Link href={leafHref(nextNode, course.id)} className="btn btn-primary watch-next">
                العنصر اللي بعده: {nextNode.title}
              </Link>
            ) : null}
            <div className="watch-card-foot">
              {done ? (
                <span className="row gap-6 small" style={{ color: "var(--pos)" }}><CheckCircle2 size={15} aria-hidden /> خلصت العنصر ده</span>
              ) : (
                <form action={markNodeCompleteAction}>
                  <input type="hidden" name="courseId" value={course.id} />
                  <input type="hidden" name="nodeId" value={node.id} />
                  <input type="hidden" name="folderId" value={node.parent_id ?? ""} />
                  <SubmitButton className="btn btn-primary">خلصت</SubmitButton>
                </form>
              )}
              {node.kind === "video" && youtubeId(String(payload.url ?? "")) ? (
                <Link href={autoplay ? here : `${here}?play=1`} className="btn btn-ghost btn-sm">
                  <Play size={14} aria-hidden /> {autoplay ? "إيقاف التشغيل التلقائي" : "تشغيل تلقائي"}
                </Link>
              ) : null}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
