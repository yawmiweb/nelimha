/**
 * أغلفة الكورسات الجاهزة: أشكال وألوان جوه المنصة، مفيش رفع صور ولا تكلفة تخزين.
 * الاختيار بيتحفظ في courses.cover_svg كـ SVG جاهز، فالكارت بيرسمه على طول.
 *
 * القوالب بتغيّر الشكل بس، واللون بييجي من المادة (cover-tone)،
 * فكل قالب بيبان محترم مع أي مادة بدل ما يكون لكل قالب لون ثابت.
 */
import { toneForSubject, type CoverTone } from "./cover-tone";

export type CoverPreset = { key: string; label: string; svg: string };

const wrap = (key: string, inner: string, tone: CoverTone) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice">` +
  `<!--cover:${key}-->` +
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0" stop-color="${tone.from}"/><stop offset="1" stop-color="${tone.to}"/></linearGradient>` +
  `<radialGradient id="hl" cx="82%" cy="4%" r="80%">` +
  `<stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
  `<rect width="600" height="300" fill="url(#g)"/><rect width="600" height="300" fill="url(#hl)"/>${inner}</svg>`;

const PATTERNS: { key: string; label: string; inner: string }[] = [
  {
    key: "aurora",
    label: "شفق",
    inner: `<circle cx="470" cy="70" r="120" fill="#fff" opacity=".12"/><circle cx="120" cy="240" r="150" fill="#fff" opacity=".08"/>` +
      `<path d="M0 210 Q150 150 300 210 T600 210" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/>`,
  },
  {
    key: "waves",
    label: "أمواج",
    inner: `<path d="M0 230 Q120 180 240 230 T480 230 T720 230 V300 H0Z" fill="#fff" opacity=".12"/>` +
      `<path d="M0 260 Q120 210 240 260 T480 260 T720 260 V300 H0Z" fill="#fff" opacity=".08"/>`,
  },
  {
    key: "grid",
    label: "شبكة",
    inner: `<g stroke="#fff" stroke-opacity=".16">${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 75}" y1="0" x2="${i * 75}" y2="300"/>`).join("")}${Array.from({ length: 5 }, (_, i) => `<line x1="0" y1="${i * 60}" x2="600" y2="${i * 60}"/>`).join("")}</g>`,
  },
  {
    key: "sunset",
    label: "غروب",
    inner: `<circle cx="300" cy="210" r="90" fill="#fff" opacity=".22"/><circle cx="300" cy="210" r="140" fill="#fff" opacity=".08"/>`,
  },
  {
    key: "night",
    label: "ليل",
    inner: `<g fill="#fff" opacity=".5">${[[80,60],[160,110],[240,50],[330,90],[420,60],[500,120],[560,50],[120,180],[380,170],[520,210]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?2:3}"/>`).join("")}</g>` +
      `<circle cx="470" cy="80" r="46" fill="#fff" opacity=".18"/>`,
  },
  {
    key: "paper",
    label: "ورق",
    inner: `<g stroke="#fff" stroke-opacity=".18" stroke-width="2">${Array.from({ length: 7 }, (_, i) => `<line x1="40" y1="${60 + i * 28}" x2="560" y2="${60 + i * 28}"/>`).join("")}</g>`,
  },
];

/** القوالب بلون مادة معيّنة، للعرض في شاشة المدرس. */
export function coverPresets(tone: CoverTone): CoverPreset[] {
  return PATTERNS.map((p) => ({ key: p.key, label: p.label, svg: wrap(p.key, p.inner, tone) }));
}

export function coverByKey(key?: string | null, tone: CoverTone = toneForSubject(null)): CoverPreset | undefined {
  const p = PATTERNS.find((x) => x.key === key);
  return p ? { key: p.key, label: p.label, svg: wrap(p.key, p.inner, tone) } : undefined;
}

/** مفتاح الغلاف المخزَّن: بنقرا العلامة اللي جوه الـSVG، وبنرجع للمقارنة النصية للأغلفة القديمة. */
export function coverKeyOf(svg?: string | null): string | null {
  if (!svg) return null;
  const m = svg.match(/<!--cover:([a-z]+)-->/);
  if (m) return m[1];
  const p = PATTERNS.find((x) => svg.includes(x.inner));
  return p?.key ?? null;
}
