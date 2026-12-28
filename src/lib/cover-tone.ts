/**
 * لون الغلاف من المادة.
 *
 * قاعدة واحدة للمنصة: الغلاف بيتلوّن بلون المادة، والقوالب بتغيّر الشكل بس.
 * كده أي مادة بتطلع غلاف متناسق، ومفيش قالب بيفرض لون مش بتاع المادة.
 */
export type CoverTone = { from: string; to: string };

const TONES: { match: RegExp; from: string; to: string }[] = [
  { match: /رياض|حساب|جبر|هندس|تفاضل/, from: "#4B2AAE", to: "#8859FF" },
  { match: /فيزي/, from: "#1F3B73", to: "#3E7BD6" },
  { match: /كيم/, from: "#0F5132", to: "#2E9E6B" },
  { match: /أحياء|احياء|علوم/, from: "#0E4C4A", to: "#2C9C93" },
  { match: /عرب|لغة عربية|نحو/, from: "#7A2E1B", to: "#D4694A" },
  { match: /إنجليز|انجليز|فرنس|لغة/, from: "#123A5C", to: "#2F7FA8" },
  { match: /تاريخ|جغراف|فلسف|اجتماع|نفس/, from: "#5A3A12", to: "#B98A3C" },
];

const DEFAULT_TONE: CoverTone = { from: "#2B2320", to: "#6B3FE0" };

export function toneForSubject(subject?: string | null): CoverTone {
  const t = TONES.find((x) => x.match.test(String(subject ?? "")));
  return t ? { from: t.from, to: t.to } : DEFAULT_TONE;
}

/** أسماء المواد بتتجاب بالمعرّف، عشان الغلاف يتلوّن من غير ما نمرر الاسم في كل صفحة. */
export function toneForSubjectId(subjectId?: string | null): CoverTone {
  if (!subjectId) return DEFAULT_TONE;
  try {
    const { get } = require("./db") as typeof import("./db");
    const row = get<{ name_ar: string }>(`SELECT name_ar FROM subjects WHERE id = ?`, subjectId);
    return toneForSubject(row?.name_ar);
  } catch {
    return DEFAULT_TONE;
  }
}
