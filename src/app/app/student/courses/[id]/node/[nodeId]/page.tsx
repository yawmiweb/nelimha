import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { PageHead } from "@/components/ui";
import { PdfViewer } from "@/components/PdfViewer";
import { SubmitButton } from "@/components/SubmitButton";
import { getCourseRow, requireUser } from "@/lib/access";
import { courseNodes, nodeById, pathTo, lockCtxFor, lockedIds, nodeLineOf } from "@/lib/contentTree";
import { markNodeCompleteAction } from "../../../../actions";

function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

export default async function StudentNodePage({ params }: { params: Promise<{ id: string; nodeId: string }> }) {
  const { id, nodeId } = await params;
  const user = await requireUser(`/app/student/courses/${id}/node/${nodeId}`);
  const course = getCourseRow(id);
  if (!course) notFound();
  const nodes = courseNodes(course.id).filter((n) => n.is_published !== 0);
  const node = nodeById(nodes, nodeId);
  if (!node) notFound();
  const ctx = lockCtxFor(user.id);
  const lock = lockedIds(nodes, ctx).has(node.id);
  const done = ctx.completed.has(node.id);
  const trail = pathTo(nodes, node.parent_id);
  const chain = trail.map((t) => t.id).join(",");
  const back = `/app/student/courses/${course.id}/content${chain ? `?open=${chain}` : ""}`;
  let payload: any = {};
  try { payload = JSON.parse(node.payload_json ?? "{}"); } catch { payload = {}; }

  return (
    <div className="page">
      <PageHead
        title={node.title}
        sub={trail.map((t) => t.title).join(" › ") || "محتوى الكورس"}
        actions={<Link href={back} className="btn btn-ghost btn-sm"><ArrowRight size={14} aria-hidden /> رجوع</Link>}
      />
      {lock ? (
        <section className="card card-pad stack gap-12">
          <div className="row gap-8 strong"><Lock size={16} aria-hidden /> العنصر ده مقفول</div>
          <p className="small muted">سلّم اللي قبله ويفتح لوحده.</p>
          <Link href={back} className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }}>رجوع للمحتوى</Link>
        </section>
      ) : (
        <section className="card card-pad stack gap-12">
          {node.kind === "video" ? (
            (() => {
              const yt = payload.url ? youtubeId(String(payload.url)) : null;
              if (yt) return <iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} title={node.title} allowFullScreen style={{ width: "100%", aspectRatio: "16 / 9", border: 0, borderRadius: 14 }} />;
              if (node.media_asset_id) return <video controls src={`/api/files/${node.media_asset_id}`} style={{ width: "100%", borderRadius: 14 }} />;
              return <p className="small muted">الفيديو لسه ما اترفعش.</p>;
            })()
          ) : null}
          {node.kind === "file" ? (
            node.media_asset_id
              ? <PdfViewer assetId={node.media_asset_id} title={node.title} pages={node.page_count} />
              : <p className="small muted">الملف لسه ما اترفعش.</p>
          ) : null}
          {node.kind === "text" ? <p className="body-text">{String(payload.body ?? "") || "لسه مفيش نص."}</p> : null}

          <div className="row between gap-12" style={{ alignItems: "center" }}>
            {done ? (
              <span className="row gap-6 small" style={{ color: "var(--ok, #1a7f5a)" }}><CheckCircle2 size={15} aria-hidden /> خلصت العنصر ده</span>
            ) : (
              <form action={markNodeCompleteAction}>
                <input type="hidden" name="courseId" value={course.id} />
                <input type="hidden" name="nodeId" value={node.id} />
                <input type="hidden" name="folderId" value={node.parent_id ?? ""} />
                <SubmitButton className="btn btn-primary btn-sm">خلصت</SubmitButton>
              </form>
            )}
            <span className="xs muted">{nodeLineOf(node)}</span>
          </div>
        </section>
      )}
    </div>
  );
}
