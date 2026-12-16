"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/* الجداول على الموبايل بتتحول لكروت: بنقرا عنوان كل عمود من الهيدر ونحطه على الخلية
   كـ data-label، والـ CSS بيرصها تحت بعضها. لو الجافاسكريبت مشتغلش، الجدول بيفضل
   جدول عادي بيتسحب أفقي، فمفيش حالة مكسورة. */
export function TableCards() {
  const pathname = usePathname();
  useEffect(() => {
    const run = () => {
      document.querySelectorAll<HTMLTableElement>("table.table").forEach((t) => {
        const heads = [...t.querySelectorAll("thead th")].map((th) => (th.textContent || "").trim());
        if (!heads.length) return;
        t.querySelectorAll("tbody tr").forEach((tr) => {
          [...tr.children].forEach((cell, i) => {
            const label = heads[i] || "";
            if (label) cell.setAttribute("data-label", label);
          });
        });
        t.classList.add("is-cards");
      });
    };
    run();
    const id = window.setTimeout(run, 500);
    return () => window.clearTimeout(id);
  }, [pathname]);
  return null;
}
