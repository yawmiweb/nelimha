"use client";

import { useState } from "react";
import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { StyledSelect } from "@/components/StyledSelect";
import { FilePick } from "@/components/FilePick";
import { countN } from "@/lib/format";
import { KIND_LABEL, LEAF_ACTION, NODE_KINDS, leafHref, type TreeNode } from "@/lib/contentTreeShared";
import { addNodeAction, deleteNodeAction, moveNodeToAction, setNodeLockAction, togglePublishAction } from "@/app/app/teacher/actions";
import {
  Folder, FolderOpen, Play, FileText, ClipboardCheck, PenLine, AlignRight,
  ChevronDown, Plus, Lock, CheckCircle2, X, MoreHorizontal, Eye, EyeOff, Trash2,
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
  courseId, nodes, canManage, locked = [], done = [], initialOpen = [],
}: {
  courseId: string;
  nodes: TreeNode[];
  canManage: boolean;
  locked?: string[];
  done?: string[];
  initialOpen?: string[];
}) {
  const [open, setOpen] = useState<string[]>(initialOpen);
  const [dragId, setDragId] = useState<string | null>(null);
  const lockedSet = new Set(locked);
  const doneSet = new Set(done);
  const isOpen = (id: string) => open.includes(id);
  const toggle = (id: string) => setOpen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const kidsOf = (pid: string | null) => nodes.filter((n) => (n.parent_id ?? null) === pid);
  const conditions = nodes.filter((n) => n.kind === "assignment" || n.kind === "exam");

  const addPanel = (parentId: string | null, label: string) => (
    <details className="tree-add" key={`add-${parentId ?? "root"}`}>
      <summary className="btn btn-outline btn-sm"><Plus size={14} aria-hidden /> إضافة داخل {label}</summary>
      <form action={addNodeAction} className="form-grid cols-2 tree-add-form">
        <input type="hidden" name="courseId" value={courseId} />
        <input type="hidden" name="parentId" value={parentId ?? ""} />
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
  );

  const row = (n: TreeNode, siblings: TreeNode[], index: number) => {
    const isFolder = n.kind === "folder";
    const kids = isFolder ? kidsOf(n.id) : [];
    const line = isFolder ? (kids.length === 0 ? "فاضي" : countN(kids.length, "element")) : nodeLine(n);
    const isLocked = lockedSet.has(n.id);
    const isDone = !isFolder && doneSet.has(n.id);
    const verb = LEAF_ACTION[n.kind];

    const body = (
      <>
        <span className={`tree-ico${isFolder ? " is-folder" : ""}`}><KindIcon kind={n.kind} big={isFolder && isOpen(n.id)} /></span>
        <span className="tree-main">
          <span className="tree-title">{n.title}</span>
          <span className="tree-meta">
            <span className="tree-type">{KIND_LABEL[n.kind] ?? "عنصر"}</span>
            {line ? <span className="tree-dot" aria-hidden>·</span> : null}
            {line ? <span className="tree-line">{line}</span> : null}
            {isDone ? <span className="tree-done"><CheckCircle2 size={12} aria-hidden /> خلصته</span> : null}
          </span>
        </span>
      </>
    );

    return (
      <div
        key={n.id}
        className={`tree-item${isLocked ? " is-locked" : ""}${dragId === n.id ? " is-dragging" : ""}`}
        draggable={canManage}
        onDragStart={() => setDragId(n.id)}
        onDragEnd={() => setDragId(null)}
        onDragOver={(e) => { if (canManage) e.preventDefault(); }}
        onDrop={(e) => {
          if (!canManage) return;
          e.preventDefault();
          const from = dragId;
          setDragId(null);
          if (from && from !== n.id) void moveNodeToAction(courseId, from, n.id);
        }}
      >
        <div className={`tree-row${isFolder ? " is-folder" : ""}`}>
          {isFolder ? (
            <button type="button" className="tree-link" onClick={() => toggle(n.id)} aria-expanded={isOpen(n.id)}>
              {body}
              <ChevronDown size={16} className={`tree-go${isOpen(n.id) ? " is-open" : ""}`} aria-hidden />
            </button>
          ) : isLocked ? (
            <span className="tree-link">{body}<Lock size={14} className="tree-lock-ico" aria-hidden /></span>
          ) : (
            <Link href={leafHref(n, courseId)} className="tree-link">{body}</Link>
          )}

          {canManage && n.lock_on ? (
            <span className="tree-cond">{n.lock_on === "completed" ? "بعد الإخلاص" : "بعد التسليم"}</span>
          ) : null}
          {canManage && isLocked && !n.lock_on ? (
            <span className="tree-cond is-inherited">مقفول بالشرط اللي قبله</span>
          ) : null}
          {canManage ? (
            <details className="tree-menu">
              <summary className="tree-more" aria-label="خيارات"><MoreHorizontal size={16} aria-hidden /></summary>
              <div className="tree-menu-body">
                <form action={setNodeLockAction} className="tree-menu-lock">
                  <span className="tree-menu-label">شرط الفتح</span>
                  <StyledSelect className="select select-sm" name="lockOn" defaultValue={n.lock_on ?? ""}>
                    <option value="">مفتوح</option>
                    <option value="submitted">بعد التسليم</option>
                    <option value="completed">بعد الإخلاص</option>
                  </StyledSelect>
                  <StyledSelect className="select select-sm" name="lockRef" defaultValue={n.lock_ref ?? ""}>
                    <option value="">اختار الواجب/الامتحان</option>
                    {conditions.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </StyledSelect>
                  <input type="hidden" name="courseId" value={courseId} />
                  <input type="hidden" name="nodeId" value={n.id} />
                  <input type="hidden" name="folderId" value="" />
                  <SubmitButton className="btn btn-outline btn-sm">حفظ الشرط</SubmitButton>
                </form>
                <form action={togglePublishAction}>
                  <input type="hidden" name="courseId" value={courseId} />
                  <input type="hidden" name="nodeId" value={n.id} />
                  <input type="hidden" name="next" value={n.is_published ? "0" : "1"} />
                  <SubmitButton className="tree-menu-item">
                    {n.is_published ? <><EyeOff size={14} aria-hidden /> إخفاء عن الطلاب</> : <><Eye size={14} aria-hidden /> نشر للطلاب</>}
                  </SubmitButton>
                </form>
                <form action={deleteNodeAction}>
                  <input type="hidden" name="courseId" value={courseId} />
                  <input type="hidden" name="nodeId" value={n.id} />
                  <input type="hidden" name="folderId" value={n.parent_id ?? ""} />
                  <SubmitButton className="tree-menu-item danger" confirm={isFolder ? "حذف المجلد وكل اللي جواه؟" : "حذف العنصر؟"}>
                    <Trash2 size={14} aria-hidden /> حذف
                  </SubmitButton>
                </form>
              </div>
            </details>
          ) : (
            <span className="tree-verb-wrap">
              {isFolder || isLocked ? null : <Link href={leafHref(n, courseId)} className="tree-verb">{verb ?? "افتح"}</Link>}
            </span>
          )}
        </div>

        {isFolder && isOpen(n.id) ? (
          <div className="tree-kids">
            <div className="tree-kids-head">
              <span className="tree-kids-label"><FolderOpen size={13} color="var(--accent)" aria-hidden /> داخل «{n.title}»</span>
              <button type="button" className="tree-close" onClick={() => toggle(n.id)}><X size={13} aria-hidden /> إغلاق</button>
            </div>
            {kids.length === 0 ? (
              <p className="xs muted" style={{ padding: "4px 0" }}>المجلد ده فاضي.</p>
            ) : kids.map((k, i) => row(k, kids, i))}
            {canManage ? addPanel(n.id, `«${n.title}»`) : null}
          </div>
        ) : null}
      </div>
    );
  };

  const roots = kidsOf(null);

  return (
    <div className={`stack gap-12 tree-root${canManage ? " is-teacher" : ""}`}>
      <div className="tree-head">
        <h3 className="row gap-8" style={{ alignItems: "center" }}>
          <FolderOpen size={17} color="var(--accent)" aria-hidden /> محتوى الكورس
        </h3>
        <span className="xs muted">{roots.length === 0 ? "لسه مفيش محتوى" : countN(roots.length, "element")}</span>
      </div>

      {roots.length === 0 ? (
        <p className="xs muted">لسه مفيش محتوى في الكورس. {canManage ? "أضف مجلد أو عنصر من الزرار تحت." : ""}</p>
      ) : (
        <div className="tree-list">
          {roots.map((n, i) => row(n, roots, i))}
        </div>
      )}

      {canManage ? addPanel(null, "الكورس") : null}
    </div>
  );
}
