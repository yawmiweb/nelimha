/**
 * أسماء أنواع عناصر المحتوى في الواجهة. مصدر واحد، وكل نوع ليه اسمه:
 * مفيش نوعين بياخدوا نفس الاسم، و«مجلد» للمجلد بس.
 */
export const KIND_NAMES: Record<string, string> = {
  lecture: "محاضرة",
  section: "قسم",
  video_youtube: "فيديو",
  video_file: "فيديو",
  pdf: "ملف",
  analysis_file: "ملف",
  image: "صورة",
  link: "رابط",
  announcement: "إعلان",
  folder: "مجلد",
  unit: "وحدة",
  assignment: "واجب",
  exam: "امتحان",
  file: "ملف",
  text: "نص",
};

/** الاسم المعروض لنوع عنصر، مع نوع التقييم لو العنصر واجب/امتحان. */
export function kindLabel(type: string, assessmentKind?: string | null): string {
  if (type === "assessment") return assessmentKind === "exam" ? "امتحان" : "واجب";
  return KIND_NAMES[type] ?? "عنصر";
}
