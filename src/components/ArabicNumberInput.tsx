"use client";
import { useState } from "react";

/**
 * خانة رقم بتتعرض بالأرقام العربية الهندية، والقيمة اللي بتوصل للسيرفر
 * بتبقى أرقام لاتينية في حقل مخفي — عشان الحساب مايتغيّرش والشاشة تفضل عربي.
 */
const AR = "0123456789";
export const toArabicDigits = (s: string) => s.replace(/[0-9]/g, (d) => AR[Number(d)]);
export const toLatinDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => String(AR.indexOf(d))).replace(/[^0-9.]/g, "");

export function ArabicNumberInput({
  name, defaultValue = "", className = "input", placeholder, required, style, id, ariaLabel,
}: {
  name: string; defaultValue?: string | number; className?: string; placeholder?: string;
  required?: boolean; style?: React.CSSProperties; id?: string; ariaLabel?: string;
}) {
  const [latin, setLatin] = useState(String(defaultValue ?? ""));
  return (
    <>
      <input
        className={className}
        type="text"
        inputMode="numeric"
        dir="ltr"
        value={toArabicDigits(latin)}
        placeholder={placeholder ? toArabicDigits(placeholder) : undefined}
        required={required}
        style={style}
        id={id}
        aria-label={ariaLabel}
        onChange={(e) => setLatin(toLatinDigits(e.target.value))}
      />
      <input type="hidden" name={name} value={latin} />
    </>
  );
}
