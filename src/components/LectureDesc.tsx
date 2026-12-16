"use client";
import { useState } from "react";

export function LectureDesc({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const words = text.trim().split(/\s+/);
  if (!text.trim()) return null;
  const short = words.slice(0, 3).join(" ");
  const more = words.length > 3;
  return (
    <span className={`lec-desc${open ? " is-open" : ""}`}>
      <span className="lec-desc-text">{open ? text : `${short}${more ? "…" : ""}`}</span>
      {more ? (
        <button type="button" className="lec-desc-more" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}>
          {open ? "أقل" : "عرض المزيد"}
        </button>
      ) : null}
    </span>
  );
}
