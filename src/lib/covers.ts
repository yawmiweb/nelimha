/**
 * أغلفة الكورسات الجاهزة: أشكال وألوان جوه المنصة، مفيش رفع صور ولا تكلفة تخزين.
 * الاختيار بيتحفظ في courses.cover_svg كـ SVG جاهز، فالكارت بيرسمه على طول.
 */
export type CoverPreset = { key: string; label: string; svg: string };

const wrap = (inner: string, from: string, to: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice">` +
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
  `<rect width="600" height="300" fill="url(#g)"/>${inner}</svg>`;

export const COVER_PRESETS: CoverPreset[] = [
  {
    key: "aurora",
    label: "شفق",
    svg: wrap(
      `<circle cx="470" cy="70" r="120" fill="#fff" opacity=".12"/><circle cx="120" cy="240" r="150" fill="#fff" opacity=".08"/>` +
      `<path d="M0 210 Q150 150 300 210 T600 210" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/>`,
      "#4B2AAE", "#8859FF"),
  },
  {
    key: "waves",
    label: "أمواج",
    svg: wrap(
      `<path d="M0 230 Q120 180 240 230 T480 230 T720 230 V300 H0Z" fill="#fff" opacity=".12"/>` +
      `<path d="M0 260 Q120 210 240 260 T480 260 T720 260 V300 H0Z" fill="#fff" opacity=".08"/>`,
      "#123A5C", "#2F7FA8"),
  },
  {
    key: "grid",
    label: "شبكة",
    svg: wrap(
      `<g stroke="#fff" stroke-opacity=".16">${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 75}" y1="0" x2="${i * 75}" y2="300"/>`).join("")}${Array.from({ length: 5 }, (_, i) => `<line x1="0" y1="${i * 60}" x2="600" y2="${i * 60}"/>`).join("")}</g>`,
      "#0F5132", "#2E9E6B"),
  },
  {
    key: "sunset",
    label: "غروب",
    svg: wrap(
      `<circle cx="300" cy="210" r="90" fill="#fff" opacity=".22"/><circle cx="300" cy="210" r="140" fill="#fff" opacity=".08"/>`,
      "#7A2E1B", "#D4694A"),
  },
  {
    key: "night",
    label: "ليل",
    svg: wrap(
      `<g fill="#fff" opacity=".5">${[[80,60],[160,110],[240,50],[330,90],[420,60],[500,120],[560,50],[120,180],[380,170],[520,210]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?2:3}"/>`).join("")}</g>` +
      `<circle cx="470" cy="80" r="46" fill="#fff" opacity=".18"/>`,
      "#1B1B2F", "#3B3B66"),
  },
  {
    key: "paper",
    label: "ورق",
    svg: wrap(
      `<g stroke="#fff" stroke-opacity=".18" stroke-width="2">${Array.from({ length: 7 }, (_, i) => `<line x1="40" y1="${60 + i * 28}" x2="560" y2="${60 + i * 28}"/>`).join("")}</g>`,
      "#5A3A12", "#B98A3C"),
  },
];

export function coverByKey(key?: string | null): CoverPreset | undefined {
  return COVER_PRESETS.find((c) => c.key === key);
}

/** مطابقة الغلاف المخزَّن بالمفتاح: بنقارن نص الـSVG، عشان الاختيار يبان مختار في الشاشة. */
export function coverKeyOf(svg?: string | null): string | null {
  if (!svg) return null;
  return COVER_PRESETS.find((c) => c.svg === svg)?.key ?? null;
}
