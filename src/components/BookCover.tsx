import { BookOpen } from "@/components/icons";

/**
 * غلاف الكتاب/الملزمة: نفس فكرة غلاف الكورس، مرسوم من هوية المنصة بلون المادة.
 * بيظهر لما المدرس ما يرفعش غلاف، عشان المتجر ما يبقاش فيه فراغات.
 */
const SUBJECT_TONE: { match: RegExp; from: string; to: string }[] = [
  { match: /رياض|حساب|جبر|هندس/, from: "#4B2AAE", to: "#8859FF" },
  { match: /فيزي/, from: "#1F3B73", to: "#3E7BD6" },
  { match: /كيم|أحياء|احياء|علوم/, from: "#0F5132", to: "#2E9E6B" },
  { match: /عرب|لغة/, from: "#7A2E1B", to: "#D4694A" },
  { match: /إنجليز|انجليز|فرنس|ألمان|إيطال|إسبان/, from: "#123A5C", to: "#2F7FA8" },
  { match: /تاريخ|جغراف|فلسف|اجتماع|نفس/, from: "#5A3A12", to: "#B98A3C" },
];

export function BookCover({ title, subject, className = "" }: {
  title?: string | null; subject?: string | null; className?: string;
}) {
  const tone = SUBJECT_TONE.find((t) => t.match.test(String(subject ?? ""))) ?? { from: "#2B2320", to: "#6B3FE0" };
  return (
    <div className={`cover book-cover ${className}`} style={{ background: `linear-gradient(135deg, ${tone.from}, ${tone.to})` }} aria-hidden="true">
      <BookOpen size={18} className="book-cover-ico" />
      <span className="book-cover-subject">{subject ?? "ملزمة"}</span>
      {/* الكلمة الصغيرة بتظهر بس لما فوقها اسم مادة، عشان ما تتكررش */}
      {subject ? <span className="book-cover-title">ملزمة</span> : null}
    </div>
  );
}
