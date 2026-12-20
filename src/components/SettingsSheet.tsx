"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Overlay } from "./Overlay";
import { X } from "@/components/icons";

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

  return (
    <>
      <button type="button" className={triggerClass} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {label}
      </button>
      {open ? (
        <Overlay onClose={() => setOpen(false)} className="sheet" labelledBy="settings-sheet-title">
          <div className="sheet-head">
            <div>
              <div className="sheet-title" id="settings-sheet-title">{title}</div>
              {sub ? <div className="sheet-sub">{sub}</div> : null}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="إغلاق">
              <X size={16} aria-hidden />
            </button>
          </div>
          <div className="stack gap-12">{children}</div>
        </Overlay>
      ) : null}
    </>
  );
}
