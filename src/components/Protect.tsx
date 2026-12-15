"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";

/**
 * حماية المحتوى داخل المتصفح: علامة مائية متحركة باسم المستخدم ورقمه،
 * ومنع النسخ والقص والطباعة والقائمة اليمنى والسحب، وتنبيه عند فتح أدوات المطوّر.
 * ما لا يمكن منعه في المتصفح: تصوير الشاشة بكاميرا موبايل أو لقطة نظام من الهاتف،
 * ولذلك مكتوب في الواجهة بوضوح.
 */
export function Protected({
  children, watermark, note = true, label,
}: { children: React.ReactNode; watermark: string; note?: boolean; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [devOpen, setDevOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [blocked, setBlocked] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const stop = (e: Event) => { e.preventDefault(); return false; };
    const noSelect = (e: Event) => { const t = e.target as HTMLElement; if (!t.closest("input,textarea")) e.preventDefault(); };
    el.addEventListener("contextmenu", stop);
    el.addEventListener("copy", stop);
    el.addEventListener("cut", stop);
    el.addEventListener("dragstart", stop);
    el.addEventListener("selectstart", noSelect);
    const beforePrint = () => setBlocked("الطباعة متوقفة على هذا المحتوى المحمي.");
    window.addEventListener("beforeprint", beforePrint);
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["s", "p", "c", "u"].includes(k)) { e.preventDefault(); setBlocked("اختصار الحفظ والطباعة والنسخ متوقف على المحتوى المحمي."); }
      if (k === "printscreen") setBlocked("لقطة الشاشة من الجهاز لا يمكن منعها من المتصفح — العلامة المائية بتوضح مصدر أي تسريب.");
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setInterval(() => {
      const wDiff = window.outerWidth - window.innerWidth;
      const hDiff = window.outerHeight - window.innerHeight;
      setDevOpen(wDiff > 170 || hDiff > 200);
      setTick((t) => t + 1);
    }, 1200);
    return () => {
      el.removeEventListener("contextmenu", stop);
      el.removeEventListener("copy", stop);
      el.removeEventListener("cut", stop);
      el.removeEventListener("dragstart", stop);
      el.removeEventListener("selectstart", noSelect);
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("keydown", onKey);
      window.clearInterval(timer);
    };
  }, []);

  const marks = useMemo(() => {
    const seed = tick % 6;
    return Array.from({ length: 6 }).map((_, i) => {
      const row = (i + seed) % 6;
      return { top: `${8 + row * 16}%`, left: `${(i % 2) * 38 + ((seed * 7 + i * 13) % 24)}%` };
    });
  }, [tick]);

  return (
    <div className="stack gap-8">
      {devOpen ? (
        <div className="devbar">
          <ShieldAlert size={14} style={{ verticalAlign: "-2px", marginInlineEnd: 6 }} />
          أدوات المطوّر مفتوحة — المحتوى محمي، وأي تسريب بيظهر عليه اسم صاحب الحساب.
        </div>
      ) : null}
      <div className="protected" ref={box}>
        <div className="wm-layer" aria-hidden="true">
          {marks.map((m, i) => (
            <span key={i} className="wm-item" style={{ top: m.top, left: m.left }}>{watermark}</span>
          ))}
        </div>
        {children}
      </div>
      {blocked ? <div className="protect-note" role="status">{blocked}</div> : null}
      {note ? (
        <div className="protect-note">
          <ShieldAlert size={15} style={{ flex: "0 0 auto", marginTop: 2 }} />
          <span>
            {label ?? "المحتوى محمي"}: علامة مائية باسمك ورقمك فوق الصفحة، ومنع للنسخ والقص والطباعة والقائمة اليمنى وأدوات المطوّر.
            لقطات شاشة الموبايل أو تصوير الشاشة بكاميرا تاني <strong>مش ممكن منعها من المتصفح</strong> — بنقولها بصراحة.
          </span>
        </div>
      ) : null}
    </div>
  );
}
