"use client";
import { useState } from "react";
import { X } from "@/components/icons";

export interface BannerItem { id: string; title: string; body: string; style_key: string; owner_kind: string }

// الألوان مكتوبة هنا كمان كـ inline style عشان البانر يبان مهما حصل في الـ CSS.
const LOOK: Record<string, { background: string; color: string; border?: string }> = {
  glow: { background: "linear-gradient(135deg, #5b2ee0, #8859ff 70%, #a98bff)", color: "#fff" },
  cream: { background: "linear-gradient(135deg, #fff8ee, #f9e3d5)", color: "#4a2b6b", border: "1px solid #f0d9c6" },
  night: { background: "linear-gradient(135deg, #1b1430, #33235c)", color: "#f4eeff" },
  peach: { background: "linear-gradient(135deg, #f9e3d5, #ffd3c2)", color: "#6b3a2b" },
};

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
        <button
          key={a.id}
          type="button"
          className={`nb nb-${a.style_key}`}
          style={{ ...(LOOK[a.style_key] ?? LOOK.glow), boxShadow: "0 12px 26px rgba(38,16,90,.14)" }}
          onClick={() => dismiss(a.id)}
        >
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
