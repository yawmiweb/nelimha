"use client";
import { useEffect, useState } from "react";

/**
 * إطار الملف اللي جاي من رابط: شريط فوقه دايمًا فيه زرار الفتح في تاب جديد،
 * وحالة تحميل بدل الأبيض الفاضي، ورسالة واضحة لو الإطار ما فتحش.
 */
export function FileFrame({ src, title }: { src: string; title: string }) {
  const [state, setState] = useState<"loading" | "ready" | "slow">("loading");
  useEffect(() => {
    const t = setTimeout(() => setState((s) => (s === "loading" ? "slow" : s)), 7000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="stack gap-8">
      <div className="file-bar">
        <span className="small muted">الملف بيتعرض جوه المنصة.</span>
        <a className="btn btn-outline btn-sm" href={src} target="_blank" rel="noopener">افتح الملف في تاب جديد</a>
      </div>
      <div className="file-wrap">
        <iframe
          src={src}
          title={title}
          className="file-frame"
          onLoad={() => setState((s) => (s === "loading" ? "ready" : s))}
        />
        {state === "loading" ? (
          <div className="file-skel" aria-live="polite">
            <span className="small muted">بيتم تحميل الملف…</span>
            <span className="file-skel-line" />
            <span className="file-skel-line" style={{ width: "82%" }} />
            <span className="file-skel-line" style={{ width: "64%" }} />
          </div>
        ) : null}
        {state === "slow" ? (
          <div className="file-fallback">
            <p className="small">الملف مش ظاهر جوه الصفحة. اضغط «افتح الملف في تاب جديد» فوق عشان تشوفه.</p>
            <a className="btn btn-primary btn-sm" href={src} target="_blank" rel="noopener">افتح الملف في تاب جديد</a>
          </div>
        ) : null}
      </div>
    </div>
  );
}
