"use client";

import { useState } from "react";

/**
 * خانة كود السنتر: الكود بيتكتب أو بيتلزق بأي شكل، والخانة بتظبطه لوحدها
 * على شكل NLM-XXXX-XXXX بحروف كبيرة. ده بيوفر على الطالب اللي بيكتبه من ورقة.
 */
export function CodeInput({ name = "code" }: { name?: string }) {
  const [value, setValue] = useState("");

  const format = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
    const parts = [clean.slice(0, 3), clean.slice(3, 7), clean.slice(7, 11)].filter(Boolean);
    return parts.join("-");
  };

  return (
    <div className="code-box">
      <input
        className="input code-input"
        name={name}
        value={value}
        onChange={(e) => setValue(format(e.target.value))}
        dir="ltr"
        placeholder="NLM-XXXX-XXXX"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        inputMode="text"
        required
        aria-label="كود السنتر"
      />
      <span className="code-hint">حروف إنجليزي وأرقام بس، والشُرَط بتتحط لوحدها.</span>
    </div>
  );
}
