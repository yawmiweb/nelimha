"use client";
import { useEffect } from "react";

/**
 * شاشة أول رسم: بتتشال في نفس الفريم اللي أول محتوى (أو هيكل) بيظهر فيه.
 * مفيش سبينر ولا رسالة، شعار واسم بس.
 */
export function BootSplashKiller() {
  useEffect(() => {
    const el = document.getElementById("boot-splash");
    if (!el) return;
    let raf = 0;
    const t0 = Date.now();
    const tick = () => {
      const main = document.querySelector("main") ?? document.querySelector(".page-shell");
      const text = main ? (main.textContent ?? "").trim() : "";
      const skeleton = document.querySelector(".skel-page");
      if (text.length > 40 || skeleton || Date.now() - t0 > 8000) { el.remove(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return null;
}
