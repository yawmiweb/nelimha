"use client";

import { useState } from "react";
import { Check, Copy } from "@/components/icons";
import { ar } from "@/lib/format";

/**
 * رقم أو مرجع المستخدم محتاج ياخده أو ينسخه (رقم تحويل، رقم طلب، بيانات تواصل).
 * بيتعرض بأرقام عربية-هندية زي باقي المنصة، وبيتنسخ بضغطة، ومعلّم
 * data-copyable عشان قفل النسخ في الموقع مايمنعوش، ده بالظبط الحاجة
 * اللي الصفحة موجودة عشانها.
 */
export function Copyable({
  value, label, mono = true, className = "",
}: { value: string | number | null | undefined; label?: string; mono?: boolean; className?: string }) {
  const [done, setDone] = useState(false);
  const raw = String(value ?? "");
  if (!raw) return <span className="muted">غير محدد</span>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setDone(true);
      window.setTimeout(() => setDone(false), 1600);
    } catch {}
  };
  return (
    <button
      type="button"
      className={`copyable ${className}`}
      data-copyable
      onClick={copy}
      aria-label={label ? `انسخ ${label}` : "انسخ"}
      title="اضغط للنسخ"
    >
      <span className={mono ? "mono" : ""} dir="ltr">{ar(raw)}</span>
      {done ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
    </button>
  );
}
