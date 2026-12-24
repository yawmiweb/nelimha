import type { IconKey } from "@/lib/icons";

/**
 * أيقونة المادة من اسمها. نفس الترتيب المستخدم في ألوان الأغلفة،
 * فأيقونة المادة ولونها بيتغيّروا مع بعض. أي مادة مش معروفة بتاخد أيقونة الكتالوج.
 */
const RULES: { match: RegExp; key: IconKey }[] = [
  { match: /رياض|حساب|جبر|هندس|تفاضل|تكامل/, key: "subMath" },
  { match: /فيزي/, key: "subPhysics" },
  { match: /كيم/, key: "subChemistry" },
  { match: /أحياء|احياء|علوم الحياة/, key: "subBiology" },
  { match: /تاريخ/, key: "subHistory" },
  { match: /جغراف/, key: "subGeography" },
  { match: /فلسف|نفس|اجتماع/, key: "subPhilosophy" },
  { match: /عرب|إنجليز|انجليز|فرنس|ألمان|إيطال|إسبان|لغ/, key: "subLanguage" },
];

export function subjectIconKey(name?: string | null): IconKey {
  return RULES.find((r) => r.match.test(String(name ?? "")))?.key ?? "catalog";
}
