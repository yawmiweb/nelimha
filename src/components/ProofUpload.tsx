"use client";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

function SubmitGate({ label, disabled }: { label: string; disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={disabled || pending}>
      {pending ? "جارٍ الإرسال…" : label}
    </button>
  );
}

/** صورة التحويل إجبارية: زرار الإرسال مايتفعّلش غير لما يكون فيه ملف مختار. */
export function ProofUpload({
  name = "proof",
  label = "ارفع صورة التحويل",
  submitLabel = "أرسل طلب الشحن",
  hint = "مفيش صورة مرفوعة",
  maxMb = 5,
}: { name?: string; label?: string; submitLabel?: string; hint?: string; maxMb?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [tooBig, setTooBig] = useState<string | null>(null);
  const limit = maxMb * 1024 * 1024;
  return (
    <div className="stack gap-8">
      <span className="label">صورة التحويل (إجباري)</span>
      <span className="filepick">
        <input
          ref={ref}
          className="filepick-input"
          type="file"
          name={name}
          accept="image/*,application/pdf"
          required
          tabIndex={-1}
          onChange={(e) => {
            const input = e.currentTarget;
            const files = input.files;
            if (!files || files.length === 0) { setPicked(null); setTooBig(null); return; }
            const big = Array.from(files).find((f) => f.size > limit);
            if (big) {
              input.value = "";
              setPicked(null);
              setTooBig(`الملف ${big.name} أكبر من ${maxMb} ميجابايت. اختار صورة أصغر أو اضغطها.`);
              return;
            }
            setTooBig(null);
            setPicked(files[0].name);
          }}
        />
        <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()}>
          {label}
        </button>
        <span className={`filepick-name${picked ? " has-file" : ""}`}>{picked ?? hint}</span>
        {tooBig ? <span className="filepick-error" role="alert">{tooBig}</span> : null}
      </span>
      <SubmitGate label={submitLabel} disabled={!picked} />
      {!picked ? <span className="xs muted">ارفع صورة التحويل الأول عشان تقدر ترسل الطلب.</span> : null}
    </div>
  );
}
