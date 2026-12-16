/** شيل ترقيم العناوين اللي اتولد مع الترحيل (١. / 2- / 3) ) — العنوان يفضل زي ما المدرس كتبه */
export function cleanTitle(t: string) {
  const out = String(t || "").replace(/^\s*[\u0660-\u0669\u06F0-\u06F9\d]{1,3}\s*[\.\-–—)\u066B:]\s*/, "").trim();
  return out || String(t || "").trim();
}
