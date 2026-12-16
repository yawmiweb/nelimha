"use client";
import { useId } from "react";

/**
 * مجموعة أدوات الاختيار بهوية المنصة: نفس نصف القطر والحدود والمسافات
 * وحلقة التركيز البنفسجية بتاعة الـ Select المعتمد. عنصر المتصفح بيتفضل
 * موجود تحت الشكل (sr-only) للكيبورد وقارئات الشاشة.
 */

export function Checkbox({
  name,
  value,
  label,
  defaultChecked,
  onChange,
}: {
  name: string;
  value?: string;
  label: string;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const uid = useId();
  return (
    <label className="chk" htmlFor={uid}>
      <input
        id={uid}
        className="chk-input"
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        onChange={onChange ? (e) => onChange(e.currentTarget.checked) : undefined}
      />
      <span className="chk-box" aria-hidden>
        <svg viewBox="0 0 16 16" width="12" height="12"><path d="M2 8.5l4 4L14 3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="chk-label">{label}</span>
    </label>
  );
}

export function Radio({
  name,
  value,
  label,
  defaultChecked,
}: {
  name: string;
  value: string;
  label: string;
  defaultChecked?: boolean;
}) {
  const uid = useId();
  return (
    <label className="rad" htmlFor={uid}>
      <input id={uid} className="rad-input" type="radio" name={name} value={value} defaultChecked={defaultChecked} />
      <span className="rad-dot" aria-hidden />
      <span className="rad-label">{label}</span>
    </label>
  );
}
