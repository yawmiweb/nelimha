"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "@/components/icons";
import { kashida } from "@/lib/kashida";

/**
 * تنقل الهاتف: روابط الكورسات والمدرسين والمساعدة كانت مخفية على الهاتف
 * من غير بديل، والقائمة دي هي البديل، مربوطة بنفس المسارات الموجودة.
 */
export function PhoneMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="phone-menu">
      <button
        type="button"
        className="phone-menu-btn"
        aria-expanded={open}
        aria-controls="phone-nav"
        aria-label={open ? "اقفل قائمة التنقل" : "افتح قائمة التنقل"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>
      {open ? (
        <div id="phone-nav" className="phone-menu-panel" role="navigation" aria-label="تنقل الصفحة">
          <Link href="/courses" className="phone-menu-link" onClick={() => setOpen(false)}>{kashida("الكورسات")}</Link>
          <Link href="/teachers" className="phone-menu-link" onClick={() => setOpen(false)}>{kashida("المدرسون")}</Link>
          <Link href="/help" className="phone-menu-link" onClick={() => setOpen(false)}>{kashida("المساعدة")}</Link>
        </div>
      ) : null}
    </div>
  );
}
