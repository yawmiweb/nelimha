"use client";
import { useRef, useState } from "react";
import { UploadCloud, FileText, X } from "@/components/icons";
import { kashida } from "@/lib/kashida";

const MAX_BYTES = 5 * 1024 * 1024;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** أسماء الملفات المولّدة (أرقام طويلة بدون مسافات) مش بتتعرض زي ما هي. */
function friendlyName(file: File) {
  const raw = file.name ?? "";
  const looksGenerated = /^[\w-]{18,}$/.test(raw) || /\d{10,}/.test(raw) || raw.length > 40;
  if (file.type === "application/pdf") return looksGenerated ? "ملف PDF" : raw;
  return looksGenerated ? "صورة البطاقة" : raw;
}

function prettySize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ميجابايت`;
}

/**
 * رفع مستند الهوية: منطقة سحب بهوية المنصة، ومعاينة مصغّرة للصورة،
 * وإمكانية الإزالة والاختيار من جديد قبل الإرسال. الاختيار من الكاميرا
 * على الموبايل بيتم من زر منفصل، والملف بيتنقل للحقل المسمّى عشان يتقدم مع الفورم.
 */
export function DocumentDropzone({
  label,
  hint,
  optional = false,
}: {
  label: string;
  hint?: string;
  optional?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const lastOk = useRef<File | null>(null);
  const [preview, setPreview] = useState("");
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);

  // الملف المرفوض مش بياخد مكان اللي قبله: بنرجّع الملف الصالح الأخير للحقل.
  function restore() {
    try {
      const dt = new DataTransfer();
      if (lastOk.current) dt.items.add(lastOk.current);
      if (inputRef.current) inputRef.current.files = dt.files;
    } catch {
      /* متصفح قديم */
    }
  }

  function accept(f: File | null) {
    setErr("");
    if (!f) return;
    if (!OK_TYPES.includes(f.type)) {
      setErr("الملف لازم يكون صورة (JPG أو PNG أو WebP) أو PDF.");
      restore();
      return;
    }
    if (f.size > MAX_BYTES) {
      setErr("حجم المستند أكبر من 5 ميجابايت. صوّره بجودة أقل أو اضغطه PDF أصغر.");
      restore();
      return;
    }
    // الملف لازم يكون جوه الحقل المسمّى، سواء جه من المعرض أو من الكاميرا.
    try {
      const dt = new DataTransfer();
      dt.items.add(f);
      if (inputRef.current) inputRef.current.files = dt.files;
    } catch {
      /* متصفح قديم، الحقل هيفضل زي ما هو */
    }
    lastOk.current = f;
    setFile(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : "");
  }

  function clear() {
    setFile(null);
    lastOk.current = null;
    setPreview("");
    setErr("");
    if (inputRef.current) inputRef.current.value = "";
    if (camRef.current) camRef.current.value = "";
  }

  return (
    <div className="field">
      <span className="label">
        {kashida(label)} {optional ? null : <span className="label-tag">{kashida("مطلوب")}</span>}
      </span>
      <input
        ref={inputRef}
        type="file"
        name="document"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => accept(e.target.files?.[0] ?? null)}
      />
      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => accept(e.target.files?.[0] ?? null)}
      />

      {!file ? (
        <div
          className={`dz${drag ? " is-drag" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); accept(e.dataTransfer.files?.[0] ?? null); }}
        >
          <span className="dz-icon" aria-hidden><UploadCloud size={22} /></span>
          <span className="dz-title">{kashida("اسحب المستند هنا أو اضغط للاختيار")}</span>
          <span className="dz-sub">{kashida("صورة واضحة أو PDF، حتى 5 ميجابايت")}</span>
          <button
            type="button"
            className="btn btn-outline btn-sm dz-cam"
            onClick={(e) => { e.stopPropagation(); camRef.current?.click(); }}
          >
            {kashida("صوّر بالكاميرا")}
          </button>
        </div>
      ) : (
        <div className="dz-file">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="dz-thumb" src={preview} alt="" />
          ) : (
            <span className="dz-thumb dz-thumb-pdf" aria-hidden><FileText size={20} /></span>
          )}
          <span className="dz-meta">
            <span className="dz-name">{friendlyName(file)}</span>
            <span className="dz-size">{prettySize(file.size)}</span>
          </span>
          <button type="button" className="dz-remove" onClick={clear} aria-label={kashida("إزالة المستند")}>
            <X size={16} />
          </button>
        </div>
      )}
      {err ? <span className="dz-err">{err}</span> : null}
      {!err && hint ? <span className="field-hint">{kashida(hint)}</span> : null}
    </div>
  );
}
