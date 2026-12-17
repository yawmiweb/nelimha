import { kashida } from "@/lib/kashida";

/**
 * غلاف الكورس: خلفية متدرجة بلون المادة، وحرف المادة كبير كعلامة، واسم المادة.
 * مفيش صور مرفوعة للكورسات، فالغلاف مرسوم من هوية المنصة بدل صورة فاضية.
 */
const SUBJECT_TONE: { match: RegExp; from: string; to: string; ink: string }[] = [
  { match: /رياض|حساب|جبر|هندس/, from: "#4B2AAE", to: "#8859FF", ink: "#FFFFFF" },
  { match: /فيزي/, from: "#1F3B73", to: "#3E7BD6", ink: "#FFFFFF" },
  { match: /كيم|أحياء|احياء/, from: "#0F5132", to: "#2E9E6B", ink: "#FFFFFF" },
  { match: /عرب|لغة/, from: "#7A2E1B", to: "#D4694A", ink: "#FFFFFF" },
  { match: /إنجليز|انجليز|فرنس/, from: "#123A5C", to: "#2F7FA8", ink: "#FFFFFF" },
  { match: /تاريخ|جغراف|فلسف|اجتماع/, from: "#5A3A12", to: "#B98A3C", ink: "#FFFFFF" },
];

export function CourseCover({ subject, title, grade, className = "" }: {
  subject?: string | null; title: string; grade?: string | null; className?: string;
}) {
  const tone = SUBJECT_TONE.find((t) => t.match.test(String(subject ?? ""))) ?? { from: "#2B2320", to: "#6B3FE0", ink: "#FFFFFF" };
  const mark = String(subject ?? title).trim().charAt(0) || "ن";
  return (
    <div className={`crs-cover ${className}`} style={{ background: `linear-gradient(135deg, ${tone.from}, ${tone.to})` }} aria-hidden="true">
      <span className="crs-cover-mark">{mark}</span>
      <span className="crs-cover-subject">{kashida(String(subject ?? "كورس"))}</span>
      {grade ? <span className="crs-cover-grade">{grade}</span> : null}
    </div>
  );
}
