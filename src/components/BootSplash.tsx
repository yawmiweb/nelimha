"use client";
import { useEffect, useState } from "react";

/**
 * شاشة أول رسم: بتترسم مع أول HTML، وبتتشال بـ React (مش بإزالة يدوية من الصفحة)
 * عشان ما تكسرش الترطيب. مفيش سبينر ولا رسالة، شعار واسم بس.
 */
export function BrandSplash() {
  return (
    <div id="boot-splash" aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 90, background: "var(--bg, #FDFAF5)", display: "grid", placeItems: "center", pointerEvents: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 900, fontSize: "1.2rem", color: "var(--ink, #221B33)" }}>
        <span style={{ width: 42, height: 42, borderRadius: 13, background: "linear-gradient(150deg, #a98bff, #8859ff)", color: "#fff", display: "grid", placeItems: "center", fontSize: "1.15rem", fontWeight: 900, boxShadow: "0 8px 18px rgba(136,89,255,.35)" }}>ن</span>
        <span>نلمها</span>
      </div>
    </div>
  );
}

export function BootSplash() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    let raf = 0;
    const t0 = Date.now();
    const self = document.getElementById("boot-splash");
    const tick = () => {
      // بنقيس نص الصفحة الحقيقي: نص الـbody من غير نص السبلاش نفسه.
      const all = (document.body?.innerText ?? "").trim();
      const own = self ? (self.innerText ?? "").trim() : "";
      const text = own && all.length >= own.length ? all.length - own.length : all.length;
      if (text > 40 || Date.now() - t0 > 2500) { setDone(true); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (done) return null;
  return <BrandSplash />;
}
