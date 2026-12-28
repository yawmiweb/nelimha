import { FileFrame } from "@/components/FileFrame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, Play, ChevronLeft } from "@/components/icons";
import { PdfViewer } from "@/components/PdfViewer";
import { Protected } from "@/components/Protect";
import { WatchPlayer } from "@/components/WatchPlayer";
import { PlatformPlayer } from "@/components/PlatformPlayer";
import { detectSource } from "@/lib/playerSource";
import { tidyAr } from "@/lib/format";
import { nodeChapters } from "@/lib/chapters";
import { signedMediaUrl } from "@/lib/mediaSign";
import { SubmitButton } from "@/components/SubmitButton";
import { getCourseRow, requireUser } from "@/lib/access";
import { KIND_LABEL } from "@/lib/contentTreeShared";
import { courseNodes, nodeById, pathTo, lockCtxFor, lockedIds, leavesUnder, nodePosition, isGate, lockReason } from "@/lib/contentTree";
import { ar, pct } from "@/lib/format";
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
  const fileUrl = String(payload.url ?? "").trim();
  const isImageUrl = (u: string) => /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(u);
  const autoplay = sp.play === "1";
  const watermark = `${String((user as any).full_name ?? "").split(" ")[0]} · ${(user as any).phone ?? ""}`;
  const startAt = nodePosition(user.id, node.id);
  const siblings = leavesUnder(nodes, node.parent_id);
  const pos = siblings.findIndex((x) => x.id === node.id);
  const nextNode = siblings.slice(pos + 1).find((x) => !locked.has(x.id)) ?? null;
  const doneCount = siblings.filter((x) => ctx.completed.has(x.id) || (isGate(x) && !!x.assessment_id && ctx.submitted.has(x.assessment_id))).length;
  const folderName = tidyAr(trail.length ? trail[trail.length - 1].title : "الكورس");

  return (
    <div className="page watch-page">
      <nav className="watch-crumbs" aria-label="المسار">
        <span className="crumbs-wide">
          <Link href="/app/student/courses">كورساتي</Link>
          <ChevronLeft size={14} aria-hidden className="crumb-sep" />
          <Link href={`/app/student/courses/${course.id}`}>{tidyAr(course.title)}</Link>
          {trail.map((t) => (
            <span key={t.id} className="watch-crumb-part">
              <ChevronLeft size={14} aria-hidden className="crumb-sep" />
              <span>{tidyAr(t.title)}</span>
            </span>
          ))}
        </span>
        <Link href={`/app/student/courses/${course.id}`} className="crumbs-back">
          <ArrowRight size={14} aria-hidden />
          <span>{tidyAr(trail.length >= 2 ? trail[trail.length - 2].title : (trail[0]?.title ?? course.title))}</span>
        </Link>
      </nav>

      <header className="watch-head">
        <div className="watch-head-main">
          <h1 className="watch-title">{tidyAr(node.title)}</h1>
          <p className="watch-sub">
            {KIND_LABEL[node.kind] ?? "عنصر"}
            {trail.length ? ` · ${tidyAr(trail[trail.length - 1].title)}` : ""}
            {(() => {
              // اسم الملف الأصلي بيتعرض من غير امتداده، ولو هو نفسه عنوان الدرس مش بيتكرر.
              const raw = String(node.original_name ?? "").replace(/\.[a-z0-9]{1,5}$/i, "").trim();
              return raw && raw !== String(node.title ?? "").trim() ? ` · ${tidyAr(raw)}` : "";
            })()}
          </p>
        </div>
        <div className="watch-head-actions">
          <span className={`badge ${done ? "badge-success" : ""}`}>{done ? "خلصته" : "متاح"}</span>
          <Link href={back} className="btn btn-outline btn-sm watch-back">
            <ArrowRight size={14} aria-hidden /> العودة للكورس
          </Link>
        </div>
      </header>

      {!isLocked && node.kind === "video" ? (
        <div className="watch-progress">
          <span className="watch-progress-label">خلصت {ar(doneCount)} من {ar(siblings.length)} في {folderName}</span>
          <span className="watch-progress-bar"><span style={{ width: `${siblings.length ? Math.round((doneCount / siblings.length) * 100) : 0}%` }} /></span>
          <span className="watch-progress-count">{pct(siblings.length ? Math.round((doneCount / siblings.length) * 100) : 0)}</span>
        </div>
      ) : null}

      {isLocked ? (
        <section className="watch-card stack gap-12">
          <div className="row gap-8 strong"><Lock size={16} aria-hidden /> العنصر ده مقفول</div>
          <p className="small muted">{lockReason(nodes, node, ctx) ?? "خلّص العنصر اللي قبله، وهيتفتح لوحده."}</p>
          <Link href={back} className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }}>العودة للكورس</Link>
        </section>
      ) : (
        <>
          <section className="watch-stage">
            {node.kind === "video" ? (
              (() => {
                // فيديو الملف بيتقدّم برابط موقّع قصير الأجل مربوط بالطالب والدرس.
                const ticket = node.media_asset_id ? signedMediaUrl(String(node.media_asset_id), user.id, node.id) : null;
                const src = detectSource({
                  url: payload.url ? String(payload.url) : null,
                  fileSrc: ticket ? ticket.url : (node.media_asset_id ? `/api/files/${node.media_asset_id}` : null),
                });
                // مشغّل المنصة: نفس الواجهة فوق أي مصدر (يوتيوب رسمي أو ملف عندنا).
                return (
                  <Protected watermark="" label="الفيديو محمي" note={false}>
                    <PlatformPlayer
                      source={src}
                      title={tidyAr(node.title)}
                      startAt={startAt}
                      ticketHref={ticket ? `/api/media/ticket?nodeId=${node.id}` : undefined}
                      expiresAt={ticket ? ticket.exp : undefined}
                      chapters={nodeChapters(node)}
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
                ? <Protected watermark={watermark} label="الملف محمي"><PdfViewer assetId={node.media_asset_id} title={tidyAr(node.title)} pages={node.page_count} /></Protected>
                : fileUrl
                  ? (isImageUrl(fileUrl)
                      ? <div className="watch-card" style={{ textAlign: "center" }}><img src={fileUrl} alt={node.title} style={{ maxWidth: "100%", borderRadius: 12 }} /></div>
                      : <FileFrame src={fileUrl} title={tidyAr(node.title)} />)
                  : <p className="small muted">الملف لسه ما اترفعش.</p>
            ) : null}
            {node.kind === "text" ? (
              <div className="watch-card"><p className="body-text">{String(payload.body ?? "") || "لسه مفيش نص."}</p></div>
            ) : null}
          </section>

          <section className="watch-foot">
            <div className="watch-foot-info">
              {done ? (
                <span className="row gap-6 small watch-done"><CheckCircle2 size={14} aria-hidden /> خلصت العنصر ده</span>
              ) : (
                <span className="small muted">العنصر ده لسه ما اتخلصش</span>
              )}
            </div>
            <div className="watch-foot-actions">
              {node.kind === "video" && youtubeId(String(payload.url ?? "")) ? (
                <Link href={autoplay ? here : `${here}?play=1`} className="btn btn-ghost btn-sm">
                  <Play size={14} aria-hidden /> {autoplay ? "إيقاف التشغيل التلقائي" : "تشغيل تلقائي"}
                </Link>
              ) : null}
              {done ? null : (
                <form action={markNodeCompleteAction}>
                  <input type="hidden" name="courseId" value={course.id} />
                  <input type="hidden" name="nodeId" value={node.id} />
                  <input type="hidden" name="folderId" value={node.parent_id ?? ""} />
                  <SubmitButton className="btn btn-outline btn-sm">علّمه خلص</SubmitButton>
                </form>
              )}
              {nextNode ? (
                <Link href={leafHref(nextNode, course.id)} className="btn btn-primary btn-sm watch-next">
                  اللي بعده
                  <span className="watch-next-title">{nextNode.title}</span>
                </Link>
              ) : null}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
