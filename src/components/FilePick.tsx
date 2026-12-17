"use client";
import { useRef, useState } from "react";

/** اختيار ملف بواجهتنا: زرار عربي + اسم الملف، بدل الأزرار الإنجليزية الافتراضية للمتصفح. */
export function FilePick({
  name, accept, label = "اختار ملف", hint = "مفيش ملف مختار", required, multiple,
}: { name: string; accept?: string; label?: string; hint?: string; required?: boolean; multiple?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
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
          const files = e.currentTarget.files;
          if (!files || files.length === 0) { setPicked(null); return; }
          setPicked(files.length === 1 ? files[0].name : `${files.length} ملفات: ${files[0].name} …`);
        }}
      />
      <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()}>
        {label}
      </button>
      <span className={`filepick-name${picked ? " has-file" : ""}`}>{picked ?? hint}</span>
    </span>
  );
}
