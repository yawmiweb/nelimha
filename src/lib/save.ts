/**
 * حالة الحفظ من عدد الصفوف اللي اتغيّرت فعلاً في الداتابيز.
 * «اتحفظ» متظهرش لمجرد إن الفورم اتبعت — لازم يكون في صف اتغيّر.
 */
export function savedParam(changes: number | { changes?: number } | null | undefined): string {
  const n = typeof changes === "number" ? changes : Number(changes?.changes ?? 0);
  return n > 0 ? "saved=1" : "saved=0";
}
