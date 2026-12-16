"use client";
import { useMemo, useState } from "react";
import { Select } from "./Select";
import { kashida } from "@/lib/kashida";

export type SystemRow = { id: string; name_ar: string };
export type GradeRow = { id: string; system_id: string; name_ar: string };
export type BranchRow = { id: string; grade_level_id: string; name_ar: string };

/**
 * سلسلة النظام ← الصف ← الشعبة.
 * كل قائمة بتتبني من صفوف قاعدة البيانات نفسها، مش من قايمة مكتوبة في الكود:
 * الصف بياخد صفوفه اللي `system_id` بتاعها = النظام المختار، والشعبة اللي
 * `grade_level_id` بتاعها = الصف المختار. وتغيير الأب بيمسح الأبناء فورًا
 * عشان مفيش قيمة قديمة تتقدم.
 */
export function AcademicFields({
  systems,
  grades,
  branches,
}: {
  systems: SystemRow[];
  grades: GradeRow[];
  branches: BranchRow[];
}) {
  const [systemId, setSystemId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [branchId, setBranchId] = useState("");

  const gradeOptions = useMemo(
    () => grades.filter((g) => g.system_id === systemId).map((g) => ({ value: g.id, label: g.name_ar })),
    [grades, systemId]
  );
  const branchOptions = useMemo(
    () => branches.filter((b) => b.grade_level_id === gradeId).map((b) => ({ value: b.id, label: b.name_ar })),
    [branches, gradeId]
  );

  return (
    <div className="form-grid">
      <div className="field">
        <span className="label">{kashida("النظام التعليمي")}</span>
        <Select
          name="system_id"
          value={systemId}
          options={systems.map((s) => ({ value: s.id, label: s.name_ar }))}
          placeholder="اختار النظام"
          onChange={(v) => {
            setSystemId(v);
            setGradeId("");
            setBranchId("");
          }}
        />
      </div>
      <div className="field">
        <span className="label">{kashida("الصف")}</span>
        <Select
          name="grade_id"
          value={gradeId}
          disabled={!systemId}
          options={gradeOptions}
          placeholder={systemId ? "اختار الصف" : "اختار النظام الأول"}
          onChange={(v) => {
            setGradeId(v);
            setBranchId("");
          }}
        />
      </div>
      {gradeId && branchOptions.length > 0 ? (
        <div className="field">
          <span className="label">
            {kashida("الشعبة / المسار")} <span className="label-tag">{kashida("اختياري")}</span>
          </span>
          <Select
            name="branch_id"
            value={branchId}
            options={branchOptions}
            placeholder="بدون تحديد"
            onChange={setBranchId}
          />
        </div>
      ) : null}
    </div>
  );
}
