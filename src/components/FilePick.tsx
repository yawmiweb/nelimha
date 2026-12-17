"use client";
import { useRef, useState } from "react";

function arDigits(s: string) {
  return s.replace(/[0-9]/g, (d) => "0123456789"[Number(d)]);
}

/** اختيار ملف بواجهتنا: زرار عربي + اسم الملف، بدل الأزرار الإنجليزية الافتراضية للمتصفح. */
export function FilePick({
  name, accept, label = "اختار ملف", hint = "مفيش ملف مختار", required, multiple, maxMb = 40,
}: { name: string; accept?: string; label?: string; hint?: string; required?: boolean; multiple?: boolean; maxMb?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [tooBig, setTooBig] = useState<string | null>(null);
  const limit = maxMb * 1024 * 1024;
  return (
    <span className="filepick">
      <input
        ref={ref}
        className="filepick-input"
        type="file"
        name={name}
        accept={accept}
        required={required}
        multiple={multiple}
        tabIndex={-1}
        onChange={(e) => {
          const input = e.currentTarget;
          const files = input.files;
          if (!files || files.length === 0) { setPicked(null); setTooBig(null); return; }
          const big = Array.from(files).find((f) => f.size > limit);
          if (big) {
            // بنمسح الاختيار فورًا: الملف الكبير مايتعبّاش ولا يتبعت للسيرفر أصلًا.
            input.value = "";
            setPicked(null);
            setTooBig(`الملف ${big.name} حجمه ${arDigits(String(Math.ceil(big.size / 1048576)))} ميجابايت، والحد الأقصى ${arDigits(String(maxMb))} ميجابايت. اختار ملف أصغر.`);
            return;
          }
          setTooBig(null);
          setPicked(files.length === 1 ? files[0].name : `${files.length} ملفات: ${files[0].name} …`);
        }}
      />
      <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()}>
        {label}
      </button>
      <span className={`filepick-name${picked ? " has-file" : ""}`}>{picked ?? hint}</span>
      {tooBig ? <span className="filepick-error" role="alert">{tooBig}</span> : null}
    </span>
  );
}
