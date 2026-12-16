"use client";
import { useState } from "react";
import { X } from "lucide-react";

export interface BannerItem { id: string; title: string; body: string; style_key: string; owner_kind: string }

export function AnnouncementBanner({ items }: { items: BannerItem[] }) {
  const [live, setLive] = useState(items);
  if (!live.length) return null;

  const dismiss = (id: string) => {
    setLive((prev) => prev.filter((x) => x.id !== id));
    fetch("/api/announcements/dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  return (
    <div className="ann-stack">
      {live.map((a) => (
        <button key={a.id} type="button" className={`nb nb-${a.style_key}`} onClick={() => dismiss(a.id)}>
          <span className="nb-glow" aria-hidden />
          <span className="nb-text">
            <span className="nb-title">{a.title}</span>
            <span className="nb-body">{a.body}</span>
          </span>
          <span className="nb-x" aria-hidden><X size={14} /></span>
        </button>
      ))}
    </div>
  );
}
