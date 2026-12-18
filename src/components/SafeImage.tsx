"use client";
import { useEffect, useRef, useState } from "react";

/**
 * صورة بتحترم غياب الملف: لو الصورة مش موجودة على السيرفر بنعرض سطر بديل
 * بدل أيقونة الصورة المكسورة.
 */
export function SafeImage({ src, alt, note = "الصورة مش متاحة دلوقتي", fallback, className, style }: {
  src: string; alt: string; note?: string; fallback?: React.ReactNode; className?: string; style?: React.CSSProperties;
}) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement | null>(null);
  // الصورة ممكن تكون فشلت قبل ما الجافاسكريبت يشتغل، فبنفحص حالتها بعد التحميل كمان
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);
  if (failed) {
    if (fallback) return <>{fallback}</>;
    return (
      <div className="safe-img-missing" style={style}>
        <span>{note}</span>
      </div>
    );
  }
  return <img ref={ref} src={src} alt={alt} className={className} style={style} onError={() => setFailed(true)} />;
}
