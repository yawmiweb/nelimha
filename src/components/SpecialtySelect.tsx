"use client";
import { useState } from "react";
import { Select } from "./Select";
import { kashida } from "@/lib/kashida";

/** تخصص الفريلانسر: اختيار واحد من قايمة مجمّعة، و«فريلانسر حر» بيفتح خانة نصية إلزامية. */
export function SpecialtySelect({ options }: { options: { value: string; label: string; group?: string }[] }) {
  const [value, setValue] = useState("");
  return (
    <>
      <div className="field">
        <span className="label">
          {kashida("التخصص")} <span className="label-tag">{kashida("مطلوب")}</span>
        </span>
        <Select name="specialty" options={options} value={value} onChange={setValue} placeholder="اختار التخصص" />
        <span className="field-hint">{kashida("اختار تخصص واحد من القايمة.")}</span>
      </div>
      {value === "fs_free" ? (
        <label className="field">
          <span className="label">{kashida("اكتب تخصصك")}</span>
          <input className="input" name="specialty_other" required placeholder="مثال: مصمم شعارات للمدرسين" />
          <span className="field-hint">{kashida("اكتبه بكلماتك. ولينك أعمالك تحت بيساعد الإدارة توافق أسرع.")}</span>
        </label>
      ) : null}
    </>
  );
}
