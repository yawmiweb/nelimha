"use client";
import { useEffect, useState } from "react";
import { Moon, Sun } from "@/components/icons";

/**
 * زر فاتح/غامق مباشر في الشريط العلوي.
 * بيقلب الوضع فورًا، ويحفظ الاختيار في نفس الكوكي اللي إعدادات الحساب بتقراه،
 * فالسيرفر والشاشة بيفضلوا متفقين بعد أي تنقّل أو تسجيل دخول.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.getAttribute("data-theme") === "dark");
  }, []);

  function flip() {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    document.cookie = `nelimha_theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
    // الحساب هو المصدر: نفس الوضع يفضل معاك على أي جهاز.
    void fetch("/api/theme", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme: next }) }).catch(() => {});
    setDark(next === "dark");
  }

  return (
    <button
      type="button"
      onClick={flip}
      className="appbar-icon-btn appbar-theme"
      aria-label={dark ? "الوضع الفاتح" : "الوضع الغامق"}
      title={dark ? "الوضع الفاتح" : "الوضع الغامق"}
    >
      {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
    </button>
  );
}
