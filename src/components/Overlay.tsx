"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * مصدر واحد لكل طبقة فوق الصفحة (شيت/مودال/دراور/لايت‑بوكس).
 * بيترندر في body عن طريق portal، فالـfixed بيغطي الشاشة مهما كان الأب عنده transform.
 * وبيوحّد: الخلفية الغامقة، z-index، قفل تمرير الصفحة، والإغلاق بـEsc.
 */
export function Overlay({
  onClose, children, className = "", labelledBy,
}: { onClose: () => void; children: ReactNode; className?: string; labelledBy?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  if (!mounted) return null;
  return createPortal(
    <div className="sheet-scrim" role="presentation" onClick={onClose} data-overlay="shared">
      <div
        className={className}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
