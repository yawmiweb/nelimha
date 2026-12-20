"use client";
import { useState } from "react";
import { Eye, EyeOff } from "@/components/icons";

/** حقل كلمة المرور مع زر إظهار/إخفاء. */
export function PasswordField({ name = "password", label = "كلمة المرور", autoComplete = "current-password" }: { name?: string; label?: string; autoComplete?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <label className="field">
      <span className="label">{label}</span>
      <span className="pw-wrap">
        <input
          className="input pw-input"
          type={shown ? "text" : "password"}
          name={name}
          required
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={() => setShown((v) => !v)}
          aria-pressed={shown}
          aria-label={shown ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        >
          {shown ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
    </label>
  );
}
