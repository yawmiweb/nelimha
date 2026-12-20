"use client";
import Link from "next/link";
import { ChevronDown, Lock, Check, Play, FileText, ClipboardCheck, PenLine, Image as ImageIcon, Link2, Folder, BookOpen } from "@/components/icons";
import type { LNode } from "@/lib/nodes";
import { cleanTitle } from "@/lib/nodeTitle";
import { countN } from "@/lib/format";

function nodeAction(type: string): string {
  if (type === "homework") return "تسليم الواجب";
  if (type === "exam") return "حل الامتحان";
  if (type === "pdf") return "فتح الملف";
  if (type === "video") return "مشاهدة";
  if (type === "image") return "عرض";
  if (type === "link") return "فتح";
  return "فتح";
}

const ICONS: Record<string, any> = {
  section: Folder, video: Play, pdf: BookOpen, homework: ClipboardCheck,
  exam: PenLine, image: ImageIcon, link: Link2, other: FileText,
};

/** القسم اللي جوّه العنصر الحالي بيتفتح لوحده، عشان اللي بيتفرّج عليه يبان */
function holdsCurrent(n: LNode, id: string): boolean {
  if (n.type !== "section") return false;
  return (n.children ?? []).some((c) => c.content_item_id === id || holdsCurrent(c, id));
}

function hrefFor(n: LNode) {
  if (n.type === "homework" || n.type === "exam") return `/app/student/assessments/${n.assessment_id}`;
  return `/app/student/items/${n.content_item_id}`;
}

function fmtMin(sec?: number | null) {
  if (!sec) return null;
  const m = Math.round(Number(sec) / 60);
  return m > 0 ? countN(m, "minute") : countN(sec, "second");
}

function metaText(n: LNode, dur: string | null) {
  const kind = n.type === "video" ? "فيديو" : n.type === "pdf" ? "ملف PDF" : n.type === "exam" ? "امتحان"
    : n.type === "homework" ? "واجب" : n.type === "image" ? "صورة" : n.type === "link" ? "رابط" : "محتوى";
  const bits = [kind];
  if (dur) bits.push(dur);
  if (n.type === "video") bits.push(`${n.meta?.views ?? 0} مشاهدة`);
  return bits.join(" · ");
}

export function NodeRows({ nodes, depth = 0, currentId, nextId }: { nodes: LNode[]; depth?: number; currentId?: string | null; nextId?: string | null }) {
  return (
    <div className={`nrows${depth > 0 ? " nrows-sub" : ""}`}>
      {nodes.map((n) => {
        const Icon = ICONS[n.type] ?? FileText;
        const isSection = n.type === "section";
        const dur = fmtMin(n.meta?.duration_sec);
        return (
          <details key={n.id} open={currentId && holdsCurrent(n, currentId) ? true : undefined} className={`nrow t-${n.type}${n.locked ? " is-locked" : ""}${n.done ? " is-done" : ""}${currentId && n.content_item_id === currentId ? " is-current" : ""}`}>
            <summary className="nrow-head">
              <span className="nrow-ico"><Icon size={15} /></span>
              <span className="nrow-main">
                <span className="nrow-title">{cleanTitle(n.title)}</span>
                <span className={`nrow-meta${n.locked ? " is-lock" : ""}`}>
                  {n.locked ? (<><Lock size={10} /> {n.reason}</>) : isSection ? (n.children.length === 1 ? "عنصر واحد" : countN(n.children.length, "element")) : metaText(n, dur)}
                </span>
              </span>
              <span className="nrow-side">
                {nextId && n.content_item_id === nextId ? <span className="nrow-next">كمّل من هنا</span> : null}
                {currentId && n.content_item_id === currentId ? <span className="nrow-now">إنت هنا</span> : null}
                {n.done ? <Check size={13} className="nrow-done" /> : null}
                {isSection ? <ChevronDown size={14} className="nrow-chev" />
                  : n.locked ? null : (
                    <Link href={hrefFor(n)} className="nrow-act" onClick={(e) => e.stopPropagation()}>
                      <Play size={10} /> {nodeAction(n.type)}
                    </Link>
                  )}
              </span>
            </summary>
            <div className="nrow-body">
              {isSection ? (
                n.children.length ? <NodeRows nodes={n.children} depth={depth + 1} currentId={currentId} nextId={nextId} />
                  : <p className="nrow-empty">القسم ده لسه فاضي.</p>
              ) : n.locked ? (
                <p className="nrow-lockednote"><Lock size={12} /> {n.reason}</p>
              ) : (
                <div className="nrow-content">
                  <p className="nrow-desc">
                    {n.type === "video" ? "فيديو" : n.type === "pdf" ? "ملف PDF" : n.type === "exam" ? "امتحان" : n.type === "homework" ? "واجب" : "محتوى"}
                    {dur ? <span> · {dur}</span> : null}
                    {n.type === "video" ? <span> · {n.meta?.views ?? 0} مشاهدة</span> : null}
                  </p>
                  <Link href={hrefFor(n)} className="nrow-open">{nodeAction(n.type)}</Link>
                </div>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
