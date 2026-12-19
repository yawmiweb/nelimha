"use client";

import { PdfReader } from "@/components/PdfReader";
import { clearPdfPageAction, deletePdfNoteAction, savePdfNoteAction } from "@/app/app/student/pdf-actions";
import type { PdfNote } from "@/lib/pdf-notes";

/**
 * عارض الملف في وضع الصفحة الكاملة: نفس العارض بالقلم والتظليل، بس بياخد
 * ارتفاع الشاشة كلها بدل ما يكون صندوق جوه صفحة.
 */
export function FullPdfViewer({ assetId, title, pageCount, initialNotes }: {
  assetId: string; title: string; pageCount: number | null; initialNotes: PdfNote[];
}) {
  return (
    <div className="filepage-body">
      <PdfReader
        assetId={assetId}
        title={title}
        pageCount={pageCount}
        initialNotes={initialNotes}
        onAdd={savePdfNoteAction}
        onDelete={deletePdfNoteAction}
        onClearPage={clearPdfPageAction}
        initialMode="draw"
        full
      />
    </div>
  );
}
