"use client";
import { useEffect } from "react";

/** بعد حفظ القالب/السمة: بنحدّث <html> فورًا من غير ما نستنى إعادة تحميل الصفحة. */
export function AppearanceSync({ template, palette }: { template: string; palette: string }) {
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute("data-template", template);
    el.setAttribute("data-palette", palette);
  }, [template, palette]);
  return null;
}
