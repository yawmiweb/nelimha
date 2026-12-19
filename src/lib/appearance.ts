/**
 * نظامين منفصلين لشكل المنصة:
 * - القالب (template): بيغيّر البنية والترتيب والأيقونات — مش اللون.
 * - السمة (palette): مجموعة ألوان للحدود والأزرار والكروت، بتشتغل مع أي قالب.
 * الاختيار بيتحفظ في كوكي، وبيتقرا قبل أول رسم عشان مفيش وميض.
 */
export const TEMPLATE_COOKIE = "nelimha_template";
export const PALETTE_COOKIE = "nelimha_palette";

export const TEMPLATES = [
  {
    key: "classic",
    name: "كلاسيك",
    hint: "قائمة جانبية كاملة على اليمين، وشريط علوي فيه البحث والتنبيهات، وقائمة سريعة تحت على الموبايل.",
  },
  {
    key: "split",
    name: "أفقي",
    hint: "مفيش قائمة جانبية: شريط تنقل أفقي بعرض الشاشة فوق المحتوى، والصفحة بتاخد العرض كله.",
  },
  {
    key: "focus",
    name: "مركّز",
    hint: "شريط أيقونات ضيق على الجنب، والمحتوى في عمود قراءة أوسط أهدى، والقائمة بتفتح لوحدها على الموبايل.",
  },
] as const;
export type TemplateKey = (typeof TEMPLATES)[number]["key"];

export const PALETTES = [
  { key: "nelimha", name: "نِلِمّها", hint: "أخضر غامق ولموني — هوية المنصة." },
  { key: "nile", name: "نيلي", hint: "أزرق نيلي هادي مع لمسة تركواز." },
  { key: "sand", name: "رملي", hint: "بيج ورملية دافئة، وحدود ناعمة." },
  { key: "ink", name: "حبري", hint: "حبري غامق مع وردي خفيف." },
] as const;
export type PaletteKey = (typeof PALETTES)[number]["key"];

export const DEFAULT_TEMPLATE: TemplateKey = "classic";
export const DEFAULT_PALETTE: PaletteKey = "nelimha";

export function normalizeTemplate(v?: string | null): TemplateKey {
  return (TEMPLATES.some((t) => t.key === v) ? v : DEFAULT_TEMPLATE) as TemplateKey;
}
export function normalizePalette(v?: string | null): PaletteKey {
  return (PALETTES.some((p) => p.key === v) ? v : DEFAULT_PALETTE) as PaletteKey;
}

/** سكربت ما قبل الرسم: بيحط القالب والسمة والوضع على <html> قبل أي وميض. */
export const APPEARANCE_SCRIPT = `(function(){try{
var c=document.cookie||"";
function g(n){var m=c.match(new RegExp("(?:^|; )"+n+"=([^;]+)"));return m?decodeURIComponent(m[1]):"";}
var t=g("${TEMPLATE_COOKIE}")||"${DEFAULT_TEMPLATE}";
var p=g("${PALETTE_COOKIE}")||"${DEFAULT_PALETTE}";
var el=document.documentElement;
el.setAttribute("data-template",t);
el.setAttribute("data-palette",p);
}catch(e){}})();`;
