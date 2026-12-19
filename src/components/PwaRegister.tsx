"use client";
import { useEffect } from "react";

/** بيسجل شل الأوفلاين — في الإنتاج بس، ولو المتصفح بيدعم service worker. */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const url = "/sw.js";
    const register = () => navigator.serviceWorker.register(url).catch(() => {});
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
