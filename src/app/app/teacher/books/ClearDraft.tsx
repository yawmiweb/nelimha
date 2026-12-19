"use client";
import { useEffect } from "react";

/** بيمسح نسخة النموذج المحفوظة على الجهاز بعد ما الكتاب يتحفظ بنجاح. */
export default function ClearDraft() {
  useEffect(() => {
    try { localStorage.removeItem("nelimha:booknew:draft"); } catch {}
  }, []);
  return null;
}
