"use client";
import { useState } from "react";
import { kashida } from "@/lib/kashida";

type Sp = { id: string; name_ar: string; group_ar: string };

/** التخصصات كمجموعات، و«فريلانسر حر» بيفتح خانة يكتب فيها تخصصه بنفسه. */
export function FreelancerSpecialties({ items }: { items: Sp[] }) {
  const [free, setFree] = useState(false);
  const groups = [...new Set(items.map((i) => i.group_ar))];
  return (
    <>
      {groups.map((group) => (
        <div key={group} className="check-group">
          <div className="check-group-title">{kashida(group)}</div>
          <div className="check-grid">
            {items.filter((i) => i.group_ar === group).map((sp) => (
              <label key={sp.id} className="check-row">
                <input
                  type="checkbox"
                  name="specialties"
                  value={sp.id}
                  onChange={sp.id === "fs_free" ? (e) => setFree(e.currentTarget.checked) : undefined}
                />
                <span>{kashida(sp.name_ar)}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      {free ? (
        <label className="field" style={{ marginTop: 10 }}>
          <span className="label">{kashida("اكتب تخصصك")}</span>
          <input className="input" name="specialty_other" required placeholder="مثال: مصمم شعارات للمدرسين" />
          <span className="field-hint">{kashida("اكتبه بكلماتك. ولينك أعمالك تحت بيساعد الإدارة توافق أسرع.")}</span>
        </label>
      ) : null}
    </>
  );
}
