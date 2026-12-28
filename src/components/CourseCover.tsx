import { kashida } from "@/lib/kashida";
import { toneForSubject } from "@/lib/cover-tone";

/**
 * غلاف الكورس: خلفية متدرجة بلون المادة، وحرف المادة كبير كعلامة، واسم المادة.
 * مفيش صور مرفوعة للكورسات، فالغلاف مرسوم من هوية المنصة بدل صورة فاضية.
 */
export function CourseCover({ subject, grade, className = "" }: {
  subject?: string | null; title?: string; grade?: string | null; className?: string;
}) {
  const tone = toneForSubject(subject);
  return (
    <div className={`crs-cover ${className}`} style={{ background: `linear-gradient(135deg, ${tone.from}, ${tone.to})` }} aria-hidden="true">
      <span className="crs-cover-subject">{kashida(String(subject ?? "كورس"))}</span>
      {grade ? <span className="crs-cover-grade">{grade}</span> : null}
    </div>
  );
}
