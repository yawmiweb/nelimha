"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { EyeOff, ShieldAlert } from "lucide-react";

/**
 * حماية المحتوى داخل المتصفح.
 * العلامة المائية: صغيرة، باسم المستخدم ورقمه، بتظهر ~٣ ثواني في مكان، تختفي،
 * وبعدين ترجع في مكان تاني (أركان وحواف) — عمرها ما بتقعد في نص المحتوى.
 * التعطيل: النسخ/القص/الطباعة/القائمة اليمنى/السحب/اختصارات الحفظ.
 * التعتيم: لما الصفحة تتخفي أو النافذة تفقد التركيز أو تفتح نافذة الطباعة،
 * بنوقف الفيديو ونغطي الشاشة بلون أسود لحد ما ترجع.
 * الحد الصادق: لقطة شاشة الموبايل أو تصوير الشاشة بكاميرا مش بيوصل للمتصفح أي حدث،
 * ومش ممكن يتعمى — الحماية الحقيقية في الحالة دي هي العلامة المائية المتحركة.
 */
export function Protected({
  children, watermark, note = true, label,
}: { children: React.ReactNode; watermark: string; note?: boolean; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [blackout, setBlackout] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [mark, setMark] = useState({ top: "6%", left: "62%", visible: true });

  const pauseAll = useCallback(() => {
    document.querySelectorAll<HTMLMediaElement>("video,audio").forEach((m) => { try { m.pause(); } catch {} });
    // المشغل بتاعنا بيسمع الحدث ده ويوقف نفسه من الـ API بتاع المضيف
    try { window.dispatchEvent(new Event("nelimha:pauseall")); } catch {}
  }, []);

  // العلامة المائية المتحركة
  useEffect(() => {
    const spots = [
      { top: "4%", left: "64%" }, { top: "38%", left: "6%" }, { top: "62%", left: "70%" },
      { top: "12%", left: "8%" }, { top: "72%", left: "18%" }, { top: "46%", left: "74%" },
    ];
    let i = 0;
    let hideTimer: number | undefined;
    const cycle = () => {
      setMark({ ...spots[i % spots.length], visible: true });
      i += 1;
      hideTimer = window.setTimeout(() => setMark((m) => ({ ...m, visible: false })), 3000);
    };
    cycle();
    const id = window.setInterval(cycle, 6500);
    return () => { window.clearInterval(id); if (hideTimer) window.clearTimeout(hideTimer); };
  }, []);

  // التعطيل + التعتيم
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

    const darken = (reason: string) => { pauseAll(); setBlackout(true); setNotice(reason); };
    const restore = () => setBlackout(false);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") darken("الصفحة اتخفت — الفيديو وقف والشاشة اتغطت.");
      else restore();
    };
    const onBlur = () => darken("النافذة فقدت التركيز — الفيديو وقف والشاشة اتغطت.");
    const onFocus = () => restore();
    const onPrint = () => { pauseAll(); setBlackout(true); setNotice("الطباعة متوقفة على المحتوى المحمي."); setTimeout(restore, 1200); };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["s", "p", "c", "u"].includes(k)) { e.preventDefault(); setNotice("الحفظ والطباعة والنسخ متوقفين على المحتوى المحمي."); }
      if (k === "printscreen") setNotice("لقطة الشاشة من الجهاز مش ممكن منعها من المتصفح — العلامة المائية المتحركة بتوضح مصدر أي تسريب.");
    };

    window.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeprint", onPrint);
    window.addEventListener("keydown", onKey);

    const timer = window.setInterval(() => {
      const wDiff = window.outerWidth - window.innerWidth;
      const hDiff = window.outerHeight - window.innerHeight;
      setDevOpen(wDiff > 170 || hDiff > 200);
    }, 1200);

    return () => {
      el.removeEventListener("contextmenu", stop);
      el.removeEventListener("copy", stop);
      el.removeEventListener("cut", stop);
      el.removeEventListener("dragstart", stop);
      el.removeEventListener("selectstart", noSelect);
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeprint", onPrint);
      window.removeEventListener("keydown", onKey);
      window.clearInterval(timer);
    };
  }, [pauseAll]);

  return (
    <div className="stack gap-8">
      {devOpen ? (
        <div className="devbar">
          <ShieldAlert size={14} style={{ verticalAlign: "-2px", marginInlineEnd: 6 }} />
          أدوات المطوّر مفتوحة — المحتوى محمي، وأي تسريب بيظهر عليه اسم صاحب الحساب ورقمه.
        </div>
      ) : null}
      <div className="protected" ref={box} style={{ position: "relative" }}>
        <div className="wm-layer" aria-hidden="true">
          <span
            className="wm-item"
            style={{
              top: mark.top, left: mark.left,
              opacity: mark.visible ? 0.55 : 0,
              transition: "opacity .9s ease",
            }}
          >
            {watermark}
          </span>
        </div>
        {blackout ? (
          <div className="blackout" role="alert">
            <EyeOff size={28} />
            <strong>الشاشة اتقفلت مؤقتًا</strong>
            <span className="small">{notice}</span>
            <button className="btn btn-sm" onClick={() => setBlackout(false)} style={{ background: "rgba(255,255,255,.16)", color: "#fff" }}>رجّع المحتوى</button>
          </div>
        ) : null}
        {children}
      </div>
      {notice && !blackout ? <div className="protect-note" role="status">{notice}</div> : null}
      {note ? (
        <div className="protect-note">
          <ShieldAlert size={15} style={{ flex: "0 0 auto", marginTop: 2 }} />
          <span>
            {label ?? "المحتوى محمي"}: علامة مائية متحركة باسمك ورقمك فوق المحتوى، ومنع للنسخ والطباعة والقائمة اليمنى وأدوات المطوّر،
            وتعطيم تلقائي لو الصفحة اتخفت أو النافذة فقدت التركيز أو فتحت الطباعة.
            لقطة شاشة الموبايل أو تصوير الشاشة بكاميرا <strong>مش ممكن منعها من المتصفح</strong> — الحماية في الحالة دي هي العلامة المائية.
          </span>
        </div>
      ) : null}
    </div>
  );
}
