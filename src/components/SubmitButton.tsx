"use client";
import { useFormStatus } from "react-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * زر إرسال فيه تأكيد بهوية المنصة — مفيش أي نافذة من نافذة المتصفح.
 * لو `confirm` متحدد، الضغطة بتفتح مودال بتاعنا، والتأكيد هو اللي بيسلّم الفورم.
 */
export function SubmitButton({
  children, className = "btn btn-primary", pendingText, confirm, confirmTitle = "تأكيد", confirmOk = "أيوه، كمّل",
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  confirm?: string;
  confirmTitle?: string;
  confirmOk?: string;
}) {
  const { pending } = useFormStatus();
  const [asking, setAsking] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAsking(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [asking]);

  function go() {
    setAsking(false);
    const form = btnRef.current?.form;
    if (form) form.requestSubmit(btnRef.current ?? undefined);
  }

  return (
    <>
      <button
        ref={btnRef}
        type="submit"
        className={className}
        disabled={pending}
        onClick={(e) => {
          if (confirm) { e.preventDefault(); setAsking(true); }
        }}
      >
        {pending ? (pendingText ?? "جارٍ التنفيذ…") : children}
      </button>
      {asking ? (
        <div className="sheet-scrim" role="presentation" onClick={() => setAsking(false)}>
          <div className="sheet confirm-sheet" role="dialog" aria-modal="true" aria-label={confirmTitle} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <div className="sheet-title">{confirmTitle}</div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsking(false)} aria-label="إغلاق">
                <X size={16} aria-hidden />
              </button>
            </div>
            <p className="small" style={{ marginBottom: 14 }}>{confirm}</p>
            <div className="row gap-8" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-outline" onClick={() => setAsking(false)}>رجوع</button>
              <button type="button" className="btn btn-primary" onClick={go}>{confirmOk}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
