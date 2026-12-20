"use client";

import { useState } from "react";
import { Share2, Check } from "@/components/icons";

/** مشاركة رابط الكورس: مشاركة النظام لو مدعومة، وإلا نسخ الرابط. */
export function ShareButton({ title, className = "btn btn-outline btn-sm" }: { title: string; className?: string }) {
  const [done, setDone] = useState(false);
  const share = async () => {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) await navigator.share({ title, url });
      else await navigator.clipboard.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch {}
    }
  };
  return (
    <button type="button" className={className} onClick={share}>
      {done ? <Check size={15} /> : <Share2 size={15} />} {done ? "اتنسخ الرابط" : "شارك الكورس"}
    </button>
  );
}
