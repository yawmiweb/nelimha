"use client";
import { useEffect, useState } from "react";
import { FileText } from "@/components/icons";

/**
 * عرض الملف اللي جاي من رابط.
 * على الديسكتوب: إطار جوه الصفحة، بشريط دايم فيه زرار الفتح في تاب جديد،
 * وحالة تحميل، ورسالة واضحة لو الإطار ما فتحش.
 * على الموبايل: كارت وزرار فتح مباشر، لأن متصفح أندرويد مش بيرندر PDF جوه إطار.
 */
export function FileFrame({ src, title }: { src: string; title: string }) {
  const [state, setState] = useState<"loading" | "ready" | "slow">("loading");
  useEffect(() => {
    const t = setTimeout(() => setState((s) => (s === "loading" ? "slow" : s)), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <div className="file-mob">
        <div className="file-mob-card">
          <span className="file-mob-ico"><FileText size={22} aria-hidden /></span>
          <span className="stack gap-2" style={{ flex: 1, minWidth: 0 }}>
            <span className="strong">ملف للقراءة</span>
            <span className="xs muted">الملف بيتفتح في تاب جديد على الموبايل.</span>
          </span>
        </div>
        <a className="btn btn-primary" href={src} target="_blank" rel="noopener" style={{ width: "100%" }}>افتح الملف</a>
      </div>

      <div className="file-desk">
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
    </>
  );
}
