/**
 * عرض شجرة content_nodes بنفس شكل الشجرة القديمة (وحدة ← محاضرة ← قسم ← عنصر)،
 * عشان صفحة الكورس تقدر تقرا من النموذج الجديد من غير ما تتغيّر واجهتها.
 * ملاحظة: لسه مش موصولة بصفحة الكورس — دي طبقة تحويل + اختبار مطابقة بس.
 */
import { all } from "./db";
import { courseNodes, childrenOf } from "./contentTree";

export type LegacyItem = {
  id: string; type: string; title: string; content_item_id: string | null;
  media_asset_id?: string | null; assessment_id?: string | null; duration_sec?: number | null;
  payload_json?: string | null; locked?: boolean; done?: boolean;
};
export type LegacySection = { id: string; title: string; items: LegacyItem[] };
export type LegacyLecture = { id: string; title: string; sections: LegacySection[] };
export type LegacyUnit = { id: string; title: string; lectures: LegacyLecture[] };

/** نوع العنصر القديم من نوع العقدة الجديدة. */
function legacyType(kind: string): string {
  if (kind === "video") return "video_file";
  if (kind === "file") return "pdf";
  if (kind === "exam") return "assessment";
  if (kind === "assignment") return "assessment";
  return "announcement";
}

/**
 * معرّف العنصر: لو العقدة جاية من الشجرة القديمة بنرجّع المعرّف القديم،
 * عشان القفل ومواعيد النزول والتقدم يفضلوا شغالين زي ما هما.
 */
function legacyIdOf(node: any): string {
  return node.legacy_id ? String(node.legacy_id) : String(node.id);
}

export function nodesAsUnits(courseId: string): LegacyUnit[] {
  const nodes = courseNodes(courseId);
  const roots = childrenOf(nodes, null);
  const units: LegacyUnit[] = [];
  for (const unit of roots) {
    if (unit.kind !== "folder") continue;
    const lectures: LegacyLecture[] = [];
    for (const lecture of childrenOf(nodes, unit.id)) {
      if (lecture.kind !== "folder") continue;
      const sections: LegacySection[] = [];
      for (const section of childrenOf(nodes, lecture.id)) {
        if (section.kind !== "folder") continue;
        const items: LegacyItem[] = childrenOf(nodes, section.id).map((n: any) => ({
          id: n.id,
          type: legacyType(String(n.kind)),
          title: String(n.title ?? ""),
          content_item_id: n.legacy_id && n.legacy_type === "content_item" ? String(n.legacy_id) : null,
          media_asset_id: n.media_asset_id ?? null,
          assessment_id: n.assessment_id ?? null,
          duration_sec: n.duration_sec ?? null,
          payload_json: n.payload_json ?? null,
          locked: false,
          done: false,
        }));
        sections.push({ id: legacyIdOf(section), title: String(section.title ?? ""), items });
      }
      lectures.push({ id: legacyIdOf(lecture), title: String(lecture.title ?? ""), sections });
    }
    units.push({ id: legacyIdOf(unit), title: String(unit.title ?? ""), lectures });
  }
  return units;
}

/** مقارنة سريعة بين الشجرة القديمة والجديدة: نفس عدد الوحدات/المحاضرات/الأقسام/العناصر؟ */
export function compareWithLegacy(courseId: string) {
  const legacy = all<any>(
    `SELECT u.id AS unit_id, l.id AS lecture_id, s.id AS section_id, i.id AS item_id
       FROM course_units u
       LEFT JOIN lectures l ON l.unit_id = u.id
       LEFT JOIN lecture_sections s ON s.lecture_id = l.id
       LEFT JOIN content_items i ON i.section_id = s.id
      WHERE u.course_id = ?`, courseId
  );
  const count = (key: string) => new Set(legacy.map((r: any) => r[key]).filter(Boolean)).size;
  const units = nodesAsUnits(courseId);
  const newCounts = {
    units: units.length,
    lectures: units.reduce((n, u) => n + u.lectures.length, 0),
    sections: units.reduce((n, u) => n + u.lectures.reduce((m, l) => m + l.sections.length, 0), 0),
    items: units.reduce((n, u) => n + u.lectures.reduce((m, l) => m + l.sections.reduce((k, s) => k + s.items.length, 0), 0), 0),
  };
  const oldCounts = { units: count("unit_id"), lectures: count("lecture_id"), sections: count("section_id"), items: count("item_id") };
  const ok = (Object.keys(oldCounts) as (keyof typeof oldCounts)[]).every((k) => oldCounts[k] === newCounts[k]);
  return { courseId, ok, oldCounts, newCounts };
}
