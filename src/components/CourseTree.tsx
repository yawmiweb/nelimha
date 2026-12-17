import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { StyledSelect } from "@/components/StyledSelect";
import { FilePick } from "@/components/FilePick";
import { countN } from "@/lib/format";
import {
  KIND_LABEL, LEAF_ACTION, NODE_KINDS, childrenOf, pathTo, lockReason, leafHref,
  type TreeNode, type LockCtx,
} from "@/lib/contentTree";
import { addNodeAction, deleteNodeAction, moveNodeAction, setNodeLockAction } from "@/app/app/teacher/actions";
import {
  Folder, FolderOpen, Play, FileText, ClipboardCheck, PenLine, AlignRight,
  ChevronLeft, ChevronUp, ChevronDown, Trash2, Plus, Lock, CheckCircle2,
} from "lucide-react";

function KindIcon({ kind, big }: { kind: string; big?: boolean }) {
  const s = big ? 17 : 15;
  if (kind === "folder") return big ? <FolderOpen size={s} aria-hidden /> : <Folder size={s} aria-hidden />;
  if (kind === "video") return <Play size={s} aria-hidden />;
  if (kind === "file") return <FileText size={s} aria-hidden />;
  if (kind === "assignment") return <ClipboardCheck size={s} aria-hidden />;
  if (kind === "exam") return <PenLine size={s} aria-hidden />;
  return <AlignRight size={s} aria-hidden />;
}

function fileSize(bytes?: number | null) {
  if (!bytes) return "";
  const n = bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1).replace(".", "٫")} ميجا` : `${Math.max(1, Math.round(bytes / 1024))} كيلو`;
  return n.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

/** سطر وصف المحتوى الحقيقي للعقدة، من غير أي معرّف داخلي. */
function nodeLine(n: TreeNode) {
  let payload: any = {};
  try { payload = JSON.parse(n.payload_json ?? "{}"); } catch { payload = {}; }
  if (n.kind === "file" || n.kind === "video") {
    if (n.original_name) return [n.original_name, fileSize(n.byte_size), n.page_count ? countN(n.page_count, "page") : ""].filter(Boolean).join(" · ");
    if (payload.url) {
      try {
        const host = new URL(payload.url).host.replace(/^www\./, "");
        return /youtu/.test(host) ? "فيديو على يوتيوب" : host;
      } catch { return "رابط خارجي"; }
    }
    return "";
  }
  if (n.kind === "text") {
    const body = String(payload.body ?? "").trim();
    return body.length > 64 ? `${body.slice(0, 64)}…` : body;
  }
  if (n.kind === "assignment" || n.kind === "exam") return n.q_count ? countN(n.q_count, "question") : "لسه من غير أسئلة";
  return "";
}

export function CourseTree({
  courseId, nodes, folderId, basePath, canManage, locks,
}: {
  courseId: string; nodes: TreeNode[]; folderId: string | null; basePath: string;
  canManage: boolean; locks?: LockCtx;
}) {
  const trail = pathTo(nodes, folderId);
  const current = folderId ? trail[trail.length - 1] ?? null : null;
  const rows = childrenOf(nodes, folderId);
  const folderQs = folderId ?? "";
  const ctx = locks ?? { submitted: new Set<string>(), completed: new Set<string>() };
  const conditions = nodes.filter((n) => n.kind === "assignment" || n.kind === "exam");

  return (
    <div className="stack gap-12">
      <nav className="crumbs" aria-label="مسار المحتوى">
        <Link href={basePath} className="crumb">محتوى الكورس</Link>
        {trail.map((t) => (
          <span key={t.id} className="crumb-sep">
            <ChevronLeft size={13} aria-hidden />
            {t.id === folderId
              ? <span className="crumb crumb-here">{t.title}</span>
              : <Link href={`${basePath}?folder=${t.id}`} className="crumb">{t.title}</Link>}
          </span>
        ))}
      </nav>

      {current ? (
        <div className="tree-head">
          <h3 className="row gap-8" style={{ alignItems: "center" }}>
            <FolderOpen size={17} color="var(--accent)" aria-hidden /> {current.title}
          </h3>
          <span className="xs muted">{rows.length === 0 ? "فاضي" : countN(rows.length, "element")}</span>
        </div>
      ) : (
        <div className="tree-head">
          <h3>محتوى الكورس</h3>
          <span className="xs muted">{rows.length === 0 ? "لسه مفيش محتوى" : countN(rows.length, "element")}</span>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="xs muted">المجلد ده فاضي. {canManage ? "أضف مجلد أو عنصر من الزرار تحت." : ""}</p>
      ) : (
        <div className="tree-list">
          {rows.map((n, i) => {
            const isFolder = n.kind === "folder";
            const kids = isFolder ? childrenOf(nodes, n.id) : [];
            const line = isFolder ? (kids.length === 0 ? "فاضي" : countN(kids.length, "element")) : nodeLine(n);
            const lock = lockReason(nodes, n, ctx);
            const done = !isFolder && ctx.completed.has(n.id);
            const body = (
              <>
                <span className={`tree-ico${isFolder ? " is-folder" : ""}`}><KindIcon kind={n.kind} big={isFolder} /></span>
                <span className="tree-main">
                  <span className="tree-title">{n.title}</span>
                  <span className="tree-meta">
                    <span className="tree-type">{KIND_LABEL[n.kind] ?? "عنصر"}</span>
                    {line ? <span className="tree-dot" aria-hidden>·</span> : null}
                    {line ? <span className="tree-line">{line}</span> : null}
                    {done ? <span className="tree-done"><CheckCircle2 size={12} aria-hidden /> خلصته</span> : null}
                  </span>
                  {lock ? (
                    <span className="tree-lock-note"><Lock size={12} aria-hidden /> {lock}</span>
                  ) : null}
                </span>
              </>
            );
            const verb = LEAF_ACTION[n.kind];
            return (
              <div key={n.id} className={`tree-row${isFolder ? " is-folder" : ""}${lock ? " is-locked" : ""}`}>
                {isFolder ? (
                  <Link href={`${basePath}?folder=${n.id}`} className="tree-link">{body}<ChevronLeft size={16} className="tree-go" aria-hidden /></Link>
                ) : lock ? (
                  <span className="tree-link">{body}</span>
                ) : (
                  <Link href={leafHref(n, courseId)} className="tree-link">{body}</Link>
                )}

                {canManage ? (
                  <span className="tree-actions">
                    {!isFolder || true ? (
                      <details className="tree-lock">
                        <summary className="lock-chip" title="شرط الفتح">
                          <Lock size={12} aria-hidden /> شرط الفتح
                        </summary>
                        <form action={setNodeLockAction} className="tree-lock-form">
                          <input type="hidden" name="courseId" value={courseId} />
                          <input type="hidden" name="nodeId" value={n.id} />
                          <input type="hidden" name="folderId" value={folderQs} />
                          <StyledSelect className="select select-sm" name="lockOn" defaultValue={n.lock_on ?? ""}>
                            <option value="">مفتوح</option>
                            <option value="submitted">بعد التسليم</option>
                            <option value="completed">بعد الإخلاص</option>
                          </StyledSelect>
                          <StyledSelect className="select select-sm" name="lockRef" defaultValue={n.lock_ref ?? ""}>
                            <option value="">اختار الواجب/الامتحان</option>
                            {conditions.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                          </StyledSelect>
                          <SubmitButton className="btn btn-outline btn-sm">حفظ</SubmitButton>
                        </form>
                      </details>
                    ) : null}
                    <form action={moveNodeAction}>
                      <input type="hidden" name="courseId" value={courseId} />
                      <input type="hidden" name="nodeId" value={n.id} />
                      <input type="hidden" name="folderId" value={folderQs} />
                      <input type="hidden" name="dir" value={-1} />
                      {i === 0 ? <span className="icon-btn is-off" aria-hidden /> : <SubmitButton className="icon-btn" aria-label="لأعلى"><ChevronUp size={14} aria-hidden /></SubmitButton>}
                    </form>
                    <form action={moveNodeAction}>
                      <input type="hidden" name="courseId" value={courseId} />
                      <input type="hidden" name="nodeId" value={n.id} />
                      <input type="hidden" name="folderId" value={folderQs} />
                      <input type="hidden" name="dir" value={1} />
                      {i === rows.length - 1 ? <span className="icon-btn is-off" aria-hidden /> : <SubmitButton className="icon-btn" aria-label="لتحت"><ChevronDown size={14} aria-hidden /></SubmitButton>}
                    </form>
                    <form action={deleteNodeAction}>
                      <input type="hidden" name="courseId" value={courseId} />
                      <input type="hidden" name="nodeId" value={n.id} />
                      <input type="hidden" name="folderId" value={folderQs} />
                      <SubmitButton className="icon-btn danger" confirm={isFolder ? "حذف المجلد وكل اللي جواه؟" : "حذف العنصر؟"} aria-label="حذف"><Trash2 size={14} aria-hidden /></SubmitButton>
                    </form>
                  </span>
                ) : (
                  <span className="tree-verb-wrap">
                    {isFolder || lock ? null : <Link href={leafHref(n, courseId)} className="tree-verb">{verb ?? "افتح"}</Link>}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canManage ? (
        <details className="tree-add">
          <summary className="btn btn-outline btn-sm"><Plus size={14} aria-hidden /> إضافة داخل {current ? `«${current.title}»` : "الكورس"}</summary>
          <form action={addNodeAction} className="form-grid cols-2 tree-add-form">
            <input type="hidden" name="courseId" value={courseId} />
            <input type="hidden" name="parentId" value={folderQs} />
            <label className="field">
              <span className="label">النوع</span>
              <StyledSelect className="select" name="kind" defaultValue="folder">
                {NODE_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </StyledSelect>
            </label>
            <label className="field"><span className="label">العنوان</span><input className="input" name="title" required placeholder="اسم المجلد أو العنصر" /></label>
            <label className="field"><span className="label">ملف (للفيديو أو الملف)</span><FilePick name="file" accept=".pdf,image/*,video/mp4,video/webm" label="اختار ملف" /></label>
            <label className="field"><span className="label">أو رابط (يوتيوب/خارجي)</span><input className="input" name="url" placeholder="https://youtube.com/watch?v=..." /></label>
            <label className="field"><span className="label">نص (لو النوع نص)</span><input className="input" name="body" placeholder="النص اللي الطالب يشوفه" /></label>
            <div className="field" style={{ justifyContent: "end" }}><SubmitButton className="btn btn-primary btn-sm">إضافة</SubmitButton></div>
          </form>
        </details>
      ) : null}
    </div>
  );
}
