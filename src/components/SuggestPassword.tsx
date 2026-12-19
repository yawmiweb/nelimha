"use client";
import { useState } from "react";

/**
 * حقل كلمة سر لإنشاء حساب عضو تيم: بيقدر يولّد كلمة سر قوية ويشوفها بنفسه
 * عشان ينسخها ويبعتها للعضو، لأنها مش بتظهر تاني بعد الحفظ.
 */
export function SuggestPassword({ name = "password" }: { name?: string }) {
  const [val, setVal] = useState("");
  const generate = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const buf = new Uint32Array(12);
    crypto.getRandomValues(buf);
    let out = "";
    for (const n of buf) out += chars[n % chars.length];
    setVal(out);
  };
  return (
    <label className="field">
      <span className="label">كلمة السر</span>
      <span className="row gap-6">
        <input
          className="input mono"
          name={name}
          type="text"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          minLength={8}
          required
          dir="ltr"
          autoComplete="new-password"
          placeholder="8 أحرف على الأقل"
        />
        <button type="button" className="btn btn-outline btn-sm" onClick={generate}>اقترح</button>
      </span>
      <span className="field-hint">انسخها وابعتها للعضو، مش بتظهر تاني بعد الحفظ.</span>
    </label>
  );
}
