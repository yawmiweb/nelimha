"use client";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * لوحة إعدادات بتفتح كشيت واضح فوق المحتوى: عنوان، زر إغلاق، وخلفية تقفل بالدوس برّه.
 * الشيت نفسه بيسكرول جوّاه (max-height 85vh) فمفيش حقل بيتقص في آخر الشاشة.
 */
export function SettingsSheet({
  label, title, sub, triggerClass = "btn btn-ghost btn-sm", children,
}: {
  label: ReactNode;
  title: string;
  sub?: string;
  triggerClass?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button type="button" className={triggerClass} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {label}
      </button>
      {open && mounted ? createPortal(
        <div className="sheet-scrim" role="presentation" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <div>
                <div className="sheet-title">{title}</div>
                {sub ? <div className="sheet-sub">{sub}</div> : null}
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="إغلاق">
                <X size={16} aria-hidden />
              </button>
            </div>
            <div className="stack gap-12">{children}</div>
          </div>
        </div>,
        document.body
      ) : null}
    </>
  );
}
