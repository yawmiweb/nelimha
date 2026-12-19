import { getSessionUser } from "@/lib/auth";
import { notesFor } from "@/lib/pdf-notes";
import { clearPdfPageAction, deletePdfNoteAction, savePdfNoteAction } from "@/app/app/student/pdf-actions";
import { PdfReader } from "./PdfReader";

/**
 * غلاف سيرفر للعارض: بيقرا تعليقات صاحب الجلسة على الملف ده ويمرّرها للعارض.
 * مدرس بيعاين المحاضرة بيشوف الملف من غير تعليقات (مالوش تعليقات على ملفات الطلاب).
 */
export async function PdfBlock({ assetId, title, pageCount }: { assetId: string; title: string; pageCount?: number | null }) {
  const user = await getSessionUser();
  const notes = user ? notesFor(user.id, assetId) : [];
  return (
    <PdfReader
      assetId={assetId}
      title={title}
      pageCount={pageCount}
      initialNotes={notes}
      onAdd={savePdfNoteAction}
      onDelete={deletePdfNoteAction}
      onClearPage={clearPdfPageAction}
    />
  );
}
