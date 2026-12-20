"use client";
import { useState } from "react";
import { FileText, PenLine, ExternalLink } from "@/components/icons";
import { PdfAnnotator } from "./PdfAnnotator";
import type { PdfNote } from "@/lib/pdf-notes";
import { countN } from "@/lib/format";

type Point = [number, number];

/**
 * عارض الملف: الوضع الافتراضي هو عارض المتصفح (أدق في عرض العربي)، وفيه زرار
 * «قلم وتظليل» بيفتح وضع الرسم اللي بيتحفظ على حساب الطالب.
 */
export function PdfReader({
  assetId, title, pageCount, initialNotes, onAdd, onDelete, onClearPage, initialMode = "read", full = false,
}: {
  assetId: string; title: string; pageCount?: number | null; initialNotes: PdfNote[];
  onAdd: (input: { assetId: string; page: number; kind: "pen" | "highlight"; color: string; width: number; points: Point[] }) => Promise<{ id?: string; error?: string }>;
  onDelete: (noteId: string) => Promise<{ ok?: boolean }>;
  onClearPage: (assetId: string, page: number) => Promise<{ ok?: boolean }>;
  initialMode?: "read" | "draw";
  full?: boolean;
}) {
  const [mode, setMode] = useState<"read" | "draw">(initialMode);
  return (
    <div className={`stack gap-8${full ? " pdf-full" : ""}`}>
      <div className="row gap-6 wrap">
        <button type="button" className={`btn btn-sm ${mode === "read" ? "btn-primary" : "btn-outline"}`} onClick={() => setMode("read")}>
          <FileText size={14} /> قراءة
        </button>
        <button type="button" className={`btn btn-sm ${mode === "draw" ? "btn-primary" : "btn-outline"}`} onClick={() => setMode("draw")}>
          <PenLine size={14} /> قلم وتظليل
        </button>
        <a className="btn btn-outline btn-sm" href={`/api/files/${assetId}`} target="_blank" rel="noreferrer">
          <ExternalLink size={14} /> فتح في تبويب
        </a>
      </div>
      {mode === "read" ? (
        <div className="card">
          <div className="card-head"><span className="row gap-8"><FileText size={16} /> <span className="strong small">{title}</span></span></div>
          <div style={{ background: "var(--surface-2)" }}>
            <iframe src={`/api/files/${assetId}#view=FitH`} title={title} style={{ width: "100%", height: "70vh", border: 0 }} />
          </div>
          <div className="card-body row between wrap gap-8">
            <span className="xs muted">{pageCount ? countN(pageCount, "page") : "ملف PDF"}</span>
            <span className="xs muted">للرسم على الملف: اختار «قلم وتظليل»، الرسم بيتحفظ على حسابك لوحده.</span>
          </div>
        </div>
      ) : (
        <PdfAnnotator assetId={assetId} title={title} pageCount={pageCount} initialNotes={initialNotes} onAdd={onAdd} onDelete={onDelete} onClearPage={onClearPage} full={full} />
      )}
    </div>
  );
}
