"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * معاينة صورة الإجابة: مصغّرة في الكارت، وتتكبّر في لايت‑بوكس.
 * اللايت‑بوكس بيترندر في body (portal) عشان مفيش أب بـtransform يكسّر الـfixed.
 */
export function ImagePreview({ src, alt = "صورة إجابة الطالب" }: { src: string; alt?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  const overlay = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={() => setOpen(false)}
      style={{
        position: "fixed", inset: 0, zIndex: 9999, background: "rgba(10,6,25,.86)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--card, #fff)", borderRadius: 14, padding: 12,
          maxWidth: "92vw", maxHeight: "92vh", display: "flex", flexDirection: "column", gap: 8,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          style={{ maxWidth: "88vw", maxHeight: "76vh", objectFit: "contain", borderRadius: 8, display: "block", margin: "0 auto" }}
        />
        <div className="row gap-8" style={{ justifyContent: "center" }}>
          <a href={src} target="_blank" rel="noopener" className="btn btn-outline btn-sm">فتح في تبويب</a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>إغلاق</button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="essay-thumb" aria-label="تكبير صورة الإجابة">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} />
        <span className="essay-thumb-hint">دوس للتكبير</span>
      </button>
      {open && mounted ? createPortal(overlay, document.body) : null}
    </>
  );
}
