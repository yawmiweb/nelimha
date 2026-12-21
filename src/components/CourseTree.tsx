"use client";

import { useState } from "react";
import { Overlay } from "./Overlay";
import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { StyledSelect } from "@/components/StyledSelect";
import { FilePick } from "@/components/FilePick";
import { ar, countN, latinDigits } from "@/lib/format";
import { KIND_HINT, KIND_LABEL, LEAF_ACTION, NODE_KINDS, leafHref, type TreeNode } from "@/lib/contentTreeShared";
import { addNodeAction, deleteNodeAction, moveNodeToAction, saveNodeChaptersAction, setNodeLockAction, toggleGateAction, togglePublishAction } from "@/app/app/teacher/actions";
import { chaptersToText, nodeChapters } from "@/lib/chapters";
import {
  Folder, FolderOpen, Play, FileText, ClipboardCheck, PenLine, AlignRight,
  ChevronDown, Plus, Lock, CheckCircle2, X, MoreHorizontal, Eye, EyeOff, Trash2, ArrowRight,
} from "@/components/icons";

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
  const n = bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} ميجا` : `${Math.max(1, Math.round(bytes / 1024))} كيلو`;
  return ar(n);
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
  const [sheet, setSheet] = useState<{ parentId: string | null; label: string; kind: string | null } | null>(null);
  const lockedSet = new Set(locked);
  const doneSet = new Set(done);
  const isOpen = (id: string) => open.includes(id);
  const toggle = (id: string) => setOpen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const kidsOf = (pid: string | null) => nodes.filter((n) => (n.parent_id ?? null) === pid);
  const conditions = nodes.filter((n) => n.kind === "assignment" || n.kind === "exam");

  const addPanel = (parentId: string | null, label: string) => (
    <div className="tree-add" key={`add-${parentId ?? "root"}`}>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setSheet({ parentId, label, kind: null })}>
        <Plus size={14} aria-hidden /> إضافة عنصر
      </button>
    </div>
  );

  const sheetBody = () => {
    if (!sheet) return null;
    const parentLabel = sheet.label;
    if (!sheet.kind) {
      return (
        <div className="kind-grid">
          {NODE_KINDS.map(([v, l]) => (
            <button key={v} type="button" className="kind-card" onClick={() => setSheet({ ...sheet, kind: v })}>
              <span className="kind-ico"><KindIcon kind={v} /></span>
              <span className="kind-main">
                <span className="kind-name">{l}</span>
                <span className="kind-hint">{KIND_HINT[v]}</span>
              </span>
              <ChevronDown size={15} className="kind-go" aria-hidden />
            </button>
          ))}
        </div>
      );
    }
    const kind = sheet.kind;
    return (
      <form action={addNodeAction} className="stack gap-12">
        <input type="hidden" name="courseId" value={courseId} />
        <input type="hidden" name="parentId" value={sheet.parentId ?? ""} />
        <input type="hidden" name="kind" value={kind} />
        <button type="button" className="sheet-back" onClick={() => setSheet({ ...sheet, kind: null })}>
          <ArrowRight size={14} aria-hidden /> {KIND_LABEL[kind]}
        </button>
        <label className="field"><span className="label">الاسم</span><input className="input" name="title" required placeholder={kind === "folder" ? "اسم المجلد" : "اسم العنصر"} /></label>
        <label className="field"><span className="label">الوصف (اختياري)</span><input className="input" name="description" placeholder="سطر بيظهر تحت الاسم" /></label>
        {kind === "video" ? (
          <>
            <label className="field">
              <span className="label">رابط الفيديو المباشر (mp4 أو webm)</span>
              <input className="input" name="url" placeholder="https://..." />
              <span className="xs muted">ده الطريق الأساسي للمحاضرة. الرابط بيشتغل على طول ومفيش حد لحجمه.</span>
            </label>
            <label className="field">
              <span className="label">أو ارفع ملف فيديو من عندك</span>
              <FilePick name="file" accept="video/mp4,video/webm" label="اختار فيديو" hint="MP4 أو WebM، لحد 6 ميجابايت" maxMb={6} />
              <span className="xs muted">الحد 6 ميجابايت للملف المرفوع (دقيقة تقريبًا). المحاضرة الأطول ارفعها على استضافة ملفات وحط رابطها فوق.</span>
            </label>
          </>
        ) : null}
        {kind === "file" ? (
          <>
            <label className="field">
              <span className="label">رابط الملف (اختياري)</span>
              <input className="input" name="url" placeholder="https://..." />
              <span className="xs muted">لو الملف متحوّط على درايف أو أي استضافة، حط رابطه هنا، والطالب بيفتحه جوه المنصة.</span>
            </label>
            <label className="field">
              <span className="label">أو ارفع ملف من عندك</span>
              <FilePick name="file" accept=".pdf,image/*" label="اختار ملف" hint="PDF أو صورة، لحد 6 ميجابايت" maxMb={6} />
              <span className="xs muted">لو الملف أكبر من 6 ميجابايت، اضغطه أو حطه على استضافة وحط رابطه فوق.</span>
            </label>
          </>
        ) : null}
        {kind === "text" ? (
          <label className="field"><span className="label">النص</span><textarea className="input" name="body" rows={4} placeholder="النص اللي الطالب يشوفه" /></label>
        ) : null}
        {kind === "assignment" || kind === "exam" ? (
          <p className="xs muted">بعد الإضافة هنفتح صفحة الأسئلة عشان ترفع الملف وتظبط الإجابات.</p>
        ) : null}
        <div className="row gap-8" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSheet(null)}>إلغاء</button>
          <SubmitButton className="btn btn-primary">إضافة</SubmitButton>
        </div>
      </form>
    );
  };

  const row = (n: TreeNode, siblings: TreeNode[], index: number) => {
    const isFolder = n.kind === "folder";
    const kids = isFolder ? kidsOf(n.id) : [];
    const own = (n.description ?? "").trim();
    const line = own || (isFolder ? (kids.length === 0 ? "فاضي" : countN(kids.length, "element")) : nodeLine(n));
    const isLocked = lockedSet.has(n.id);
    const isDone = !isFolder && doneSet.has(n.id);
    const verb = LEAF_ACTION[n.kind];

    const body = (
      <>
        <span className={`tree-ico${isFolder ? " is-folder" : ""}`}><KindIcon kind={n.kind} big={isFolder && isOpen(n.id)} /></span>
        <span className="tree-main">
          <span className="tree-title">{latinDigits(n.title)}</span>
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
            <span className="tree-cond is-inherited">مقفول بالشرط</span>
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
                {n.kind === "video" ? (
                  <form action={saveNodeChaptersAction} className="tree-menu-lock">
                    <span className="tree-menu-label">فصول الدرس</span>
                    <textarea
                      className="input"
                      name="chapters"
                      rows={4}
                      style={{ minHeight: 88, lineHeight: 1.6 }}
                      defaultValue={chaptersToText(nodeChapters(n))}
                      placeholder={"0:00 المقدمة\n2:30 الشرح"}
                    />
                    <span className="xs muted">سطر لكل فصل: الوقت ثم اسمه.</span>
                    <input type="hidden" name="courseId" value={courseId} />
                    <input type="hidden" name="nodeId" value={n.id} />
                    <input type="hidden" name="folderId" value={n.parent_id ?? ""} />
                    <SubmitButton className="btn btn-outline btn-sm">حفظ الفصول</SubmitButton>
                  </form>
                ) : null}
                {(n.kind === "assignment" || n.kind === "exam") ? (
                  <form action={toggleGateAction} className="tree-menu-gate">
                    <input type="hidden" name="courseId" value={courseId} />
                    <input type="hidden" name="nodeId" value={n.id} />
                    <input type="hidden" name="next" value={n.gate_after === 0 ? "1" : "0"} />
                    <SubmitButton className="tree-menu-item">
                      <Lock size={14} aria-hidden /> {n.gate_after === 0 ? "اقفل اللي بعده لحد التسليم" : "مش بيقفل اللي بعده"}
                    </SubmitButton>
                  </form>
                ) : null}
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
              <span className="tree-kids-label"><FolderOpen size={13} color="var(--accent)" aria-hidden /> جوّه المجلد</span>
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

      {canManage && sheet ? (
        <Overlay onClose={() => setSheet(null)} className="sheet">
          <div className="sheet-head">
            <div>
              <div className="sheet-title">إضافة داخل {sheet.label}</div>
              <div className="sheet-sub">{sheet.kind ? KIND_HINT[sheet.kind] : "اختار النوع الأول"}</div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSheet(null)} aria-label="إغلاق"><X size={16} aria-hidden /></button>
          </div>
          {sheetBody()}
        </Overlay>
      ) : null}
    </div>
  );
}
