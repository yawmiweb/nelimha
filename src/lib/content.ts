import { pct } from "@/lib/format";
import { all, get } from "./db";
import { isEnrolled } from "./access";

export interface UnlockCondition {
  type: "submission" | "score" | "date" | "completion" | "manual";
  assessment_id?: string;
  min_percent?: number;
  at?: string;
  content_item_id?: string;
  label?: string;
}
export interface UnlockRule { id: string; mode: "all" | "any"; conditions: UnlockCondition[] }

export interface AccessContext {
  userId: string;
  courseId: string;
  attempts: Record<string, { status: string; best_percent: number }>;
  completions: Set<string>;
  manual: Set<string>;
  enrolled: boolean;
}

export function buildAccessContext(userId: string, courseId: string): AccessContext {
  const enrolled = isEnrolled(userId, courseId);
  const rows = all<any>(
    `SELECT a.assessment_id, a.status, a.score, a.max_score
     FROM assessment_attempts a JOIN assessments s ON s.id = a.assessment_id
     WHERE s.course_id = ? AND a.student_user_id = ?`, courseId, userId
  );
  const attempts: AccessContext["attempts"] = {};
  for (const r of rows) {
    const cur = attempts[r.assessment_id] ?? { status: "", best_percent: 0 };
    const percent = r.max_score ? ((r.score ?? 0) / r.max_score) * 100 : 0;
    attempts[r.assessment_id] = {
      status: r.status === "submitted" || r.status === "graded" ? "submitted" : cur.status || r.status,
      best_percent: Math.max(cur.best_percent, percent),
    };
  }
  const completions = new Set(
    all<any>(`SELECT content_item_id FROM content_completions WHERE user_id = ?`, userId).map((r) => r.content_item_id)
  );
  const manual = new Set(
    all<any>(`SELECT scope_type || ':' || scope_id AS k FROM manual_unlocks WHERE user_id = ?`, userId).map((r) => r.k)
  );
  return { userId, courseId, attempts, completions, manual, enrolled };
}

export function getRule(ruleId: string | null | undefined): UnlockRule | null {
  if (!ruleId) return null;
  const row = get<any>(`SELECT * FROM content_unlock_rules WHERE id = ?`, ruleId);
  if (!row) return null;
  let conditions: UnlockCondition[] = [];
  try { conditions = JSON.parse(row.conditions_json); } catch { conditions = []; }
  return { id: row.id, mode: row.mode === "any" ? "any" : "all", conditions };
}

export interface UnlockResult { locked: boolean; reasons: string[] }

function conditionMet(c: UnlockCondition, ctx: AccessContext, scopeType: string, scopeId: string): { met: boolean; reason: string } {
  switch (c.type) {
    case "submission": {
      const a = c.assessment_id ? ctx.attempts[c.assessment_id] : undefined;
      return { met: !!a && a.status === "submitted", reason: c.label ?? "سلّم التقييم المطلوب أولًا" };
    }
    case "score": {
      const a = c.assessment_id ? ctx.attempts[c.assessment_id] : undefined;
      const min = c.min_percent ?? 50;
      return { met: !!a && a.best_percent >= min, reason: c.label ?? `احصل على ${pct(min)} على الأقل في التقييم المطلوب` };
    }
    case "date": {
      const met = !!c.at && Date.now() >= new Date(c.at).getTime();
      return { met, reason: c.label ?? "لم يحن موعد فتح هذا المحتوى بعد" };
    }
    case "completion": {
      const met = !!c.content_item_id && ctx.completions.has(c.content_item_id);
      return { met, reason: c.label ?? "أكمل مشاهدة المحتوى السابق أولًا" };
    }
    case "manual":
      return { met: ctx.manual.has(`${scopeType}:${scopeId}`), reason: c.label ?? "الفتح اليدوي من المدرس لم يتم بعد" };
    default:
      return { met: false, reason: "شرط غير معروف" };
  }
}

export function evaluateRule(rule: UnlockRule | null, ctx: AccessContext, scopeType: string, scopeId: string): UnlockResult {
  if (!rule || rule.conditions.length === 0) return { locked: false, reasons: [] };
  const results = rule.conditions.map((c) => conditionMet(c, ctx, scopeType, scopeId));
  if (rule.mode === "any") {
    const open = results.some((r) => r.met);
    return { locked: !open, reasons: open ? [] : results.map((r) => r.reason) };
  }
  const missing = results.filter((r) => !r.met);
  return { locked: missing.length > 0, reasons: missing.map((r) => r.reason) };
}

/* ---------- شجرة الكورس ---------- */
export function courseTree(courseId: string) {
  const units = all<any>(`SELECT * FROM course_units WHERE course_id = ? ORDER BY position`, courseId);
  const lectures = all<any>(
    `SELECT l.* FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? ORDER BY l.position`, courseId
  );
  const sections = all<any>(
    `SELECT s.* FROM lecture_sections s JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id
     WHERE u.course_id = ? ORDER BY s.position`, courseId
  );
  const items = all<any>(
    `SELECT i.* FROM content_items i JOIN lecture_sections s ON s.id = i.section_id JOIN lectures l ON l.id = s.lecture_id
     JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? ORDER BY i.position`, courseId
  );
  return units.map((u) => ({
    ...u,
    lectures: lectures.filter((l) => l.unit_id === u.id).map((l) => ({
      ...l,
      sections: sections.filter((s) => s.lecture_id === l.id).map((s) => ({
        ...s,
        items: items.filter((i) => i.section_id === s.id),
      })),
    })),
  }));
}
