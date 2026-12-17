"use client";
import { useState } from "react";

/**
 * صورة بتحترم غياب الملف: لو الصورة مش موجودة على السيرفر بنعرض سطر بديل
 * بدل أيقونة الصورة المكسورة.
 */
export function SafeImage({ src, alt, note = "الصورة مش متاحة دلوقتي", className, style }: {
  src: string; alt: string; note?: string; className?: string; style?: React.CSSProperties;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="safe-img-missing" style={style}>
        <span>{note}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} style={style} onError={() => setFailed(true)} />;
}
