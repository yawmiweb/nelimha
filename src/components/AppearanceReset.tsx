"use client";
import { useEffect } from "react";

/**
 * حساب كان مختار قالب/سمة وخطته بقت من غير السمات: بنرجّع الشكل الأساسي
 * ونمسح الكوكي القديم، عشان ما يفضلش شايف شكل مدفوع وهو مش عليه.
 */
export function AppearanceReset({ template, palette }: { template: string; palette: string }) {
  useEffect(() => {
    try {
      const maxAge = 60 * 60 * 24 * 365;
      document.cookie = `nelimha_template=${template}; path=/; max-age=${maxAge}; samesite=lax`;
      document.cookie = `nelimha_palette=${palette}; path=/; max-age=${maxAge}; samesite=lax`;
      const el = document.documentElement;
      el.setAttribute("data-template", template);
      el.setAttribute("data-palette", palette);
    } catch {}
  }, [template, palette]);
  return null;
}
