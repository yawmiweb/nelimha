/**
 * صورة المشاركة حسب المادة: اللينك اللي بيتبعت على واتساب بيبان بكارت لونه
 * واسم المادة، مش كارت عام. أي مادة مش في القايمة بترجع الكارت العام.
 */
const CARDS: { match: RegExp; file: string; name: string }[] = [
  { match: /رياض|حساب|جبر|هندس|تفاضل|تكامل/, file: "math", name: "الرياضيات" },
  { match: /فيزي/, file: "physics", name: "الفيزياء" },
  { match: /كيم/, file: "chemistry", name: "الكيمياء" },
  { match: /أحياء|احياء|علوم الحياة/, file: "biology", name: "الأحياء" },
  { match: /عرب/, file: "arabic", name: "اللغة العربية" },
  { match: /إنجليز|انجليز|فرنس|ألمان|إيطال|إسبان|لغ/, file: "languages", name: "اللغات" },
  { match: /تاريخ/, file: "history", name: "التاريخ" },
  { match: /جغراف|فلسف|نفس|اجتماع/, file: "philosophy", name: "الفلسفة والاجتماع" },
];

export type OgImage = { url: string; width: number; height: number; alt: string };

export function ogImageForSubject(subject?: string | null, fallbackAlt = "نِلِمّها"): OgImage {
  const hit = CARDS.find((c) => c.match.test(String(subject ?? "")));
  if (!hit) return { url: "/og.png", width: 1200, height: 630, alt: fallbackAlt };
  return { url: `/og/${hit.file}.png`, width: 1200, height: 630, alt: `${fallbackAlt} · ${hit.name}` };
}
