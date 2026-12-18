"use client";

import { useEffect, useState } from "react";

/** معاينة صورة الإجابة: مصغّرة في الكارت، وتتكبّر في نفس الصفحة عند الدوس. */
export function ImagePreview({ src, alt = "صورة إجابة الطالب" }: { src: string; alt?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="essay-thumb" aria-label="تكبير صورة الإجابة">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} />
        <span className="essay-thumb-hint">دوس للتكبير</span>
      </button>
      {open ? (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}>
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} />
            <div className="row gap-8" style={{ marginTop: 8 }}>
              <a href={src} target="_blank" rel="noopener" className="btn btn-outline btn-sm">فتح في تبويب</a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>إغلاق</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
