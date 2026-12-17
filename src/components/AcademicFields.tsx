"use client";
import { useMemo, useState } from "react";
import { Select } from "./Select";
import { kashida } from "@/lib/kashida";

export type SystemRow = { id: string; name_ar: string };
export type GradeRow = { id: string; system_id: string; name_ar: string };
export type BranchRow = { id: string; grade_level_id: string; name_ar: string };
export type SubjectRow = { id: string; system_id: string; name_ar: string };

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
  subjects,
  defaults,
}: {
  systems: SystemRow[];
  grades: GradeRow[];
  branches: BranchRow[];
  subjects?: SubjectRow[];
  defaults?: { systemId?: string | null; gradeId?: string | null; branchId?: string | null; subjectId?: string | null };
}) {
  const [systemId, setSystemId] = useState(defaults?.systemId ?? "");
  const [gradeId, setGradeId] = useState(defaults?.gradeId ?? "");
  const [branchId, setBranchId] = useState(defaults?.branchId ?? "");
  const [subjectId, setSubjectId] = useState(defaults?.subjectId ?? "");

  const gradeOptions = useMemo(
    () => grades.filter((g) => g.system_id === systemId).map((g) => ({ value: g.id, label: g.name_ar })),
    [grades, systemId]
  );
  const branchOptions = useMemo(
    () => branches.filter((b) => b.grade_level_id === gradeId).map((b) => ({ value: b.id, label: b.name_ar })),
    [branches, gradeId]
  );
  // المواد بتيجي من النظام المختار بس، ومرتبة أبجديًا عربي.
  const subjectOptions = useMemo(
    () =>
      (subjects ?? [])
        .filter((s) => s.system_id === systemId)
        .map((s) => ({ value: s.id, label: s.name_ar }))
        .sort((a, b) => a.label.localeCompare(b.label, "ar")),
    [subjects, systemId]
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
            setSubjectId("");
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
      {subjects && subjects.length > 0 ? (
        <div className="field">
          <span className="label">{kashida("المادة")}</span>
          <Select
            name="subject_id"
            value={subjectId}
            disabled={!systemId}
            options={subjectOptions}
            placeholder={systemId ? "اختار المادة" : "اختار النظام الأول"}
            onChange={setSubjectId}
          />
        </div>
      ) : null}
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
