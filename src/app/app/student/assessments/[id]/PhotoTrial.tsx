"use client";
import { useRef, useState } from "react";
import { Camera, Check, ImageUp, X } from "@/components/icons";

/**
 * تجربة رفع صورة قبل الامتحان: الطالب بيصوّر ورقة أو يختار صورة من جهازه،
 * وبيشوفها ظاهرة هنا. الغرض إنه يتأكد إن الكاميرا/الملفات شغالة على جهازه
 * قبل ما يبدأ، مش بنرفع الصورة ولا بنخزّنها على السيرفر.
 */
export function PhotoTrial() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [info, setInfo] = useState<string>("");
  const [error, setError] = useState<string>("");

  const pick = (file?: File | null) => {
    setError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("الملف مش صورة. اختار صورة من المعرض أو صوّر بالكاميرا."); return; }
    if (file.size > 12 * 1024 * 1024) { setError("الصورة كبيرة أوي (أكبر من 12 ميجا). صوّرها تاني بجودة أقل."); return; }
    if (url) URL.revokeObjectURL(url);
    const next = URL.createObjectURL(file);
    setUrl(next);
    const img = new Image();
    img.onload = () => setInfo(`الصورة ظاهرة تمام، ${img.naturalWidth}×${img.naturalHeight} بكسل، ${(file.size / 1024 / 1024).toFixed(1)} ميجا.`);
    img.onerror = () => { setError("الصورة مش بتتفتح على الجهاز ده. جرّب صورة تانية."); setUrl(null); };
    img.src = next;
  };

  return (
    <section className="card">
      <div className="card-head"><h3>جرّب رفع صورة</h3><span className="xs muted">اختياري، دقيقة واحدة</span></div>
      <div className="card-body stack gap-10">
        <p className="small muted" style={{ margin: 0 }}>
          لو هتصوّر ورقة حلّك، جرّب هنا الأول: صوّر أي ورقة أو اختار صورة من جهازك، ولو ظهرت تحت يبقى كل حاجة شغالة.
          الصورة دي مش بتترفع ولا بتتحفظ، بتفضل على جهازك.
        </p>
        <input
          ref={inputRef}
          className="filepick-input"
          type="file"
          accept="image/*"
          capture="environment"
          tabIndex={-1}
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
        <div className="row gap-8 wrap">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => inputRef.current?.click()}>
            <Camera size={15} /> صوّر أو اختار صورة
          </button>
          {url ? (
            <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => { URL.revokeObjectURL(url); setUrl(null); setInfo(""); }}>
              <X size={15} /> امسح التجربة
            </button>
          ) : null}
        </div>
        {error ? <p className="small" style={{ color: "var(--danger, #b42318)", margin: 0 }}>{error}</p> : null}
        {url ? (
          <div className="stack gap-6">
            <img src={url} alt="الصورة اللي جربت بيها" style={{ maxWidth: 260, maxHeight: 200, objectFit: "contain", borderRadius: 10, border: "1px solid var(--line, #e6e1f2)", background: "var(--surface-2, #f7f5fc)" }} />
            <span className="xs" style={{ color: "var(--success, #067647)" }}><Check size={13} aria-hidden /> {info}</span>
          </div>
        ) : (
          <span className="xs muted row gap-6"><ImageUp size={14} /> لسه مجربتش، مفيش صورة.</span>
        )}
      </div>
    </section>
  );
}
