/**
 * ترحيل المحتوى القديم (units → lectures → sections → items) إلى content_nodes.
 * السكربت آمن يتشغّل أكتر من مرة: كل عقدة مربوطة بـ(legacy_type, legacy_id) فمش بتتكرر.
 * مابيغيّرش ولا بيمسح أي صف قديم — النسخ القديمة تفضل زي ما هي لحد ما القارئ الجديد يغطي كل حاجة.
 */
import { all, get, id, nowIso, run } from "../src/lib/db";

type Kind = "folder" | "video" | "file" | "assignment" | "exam" | "text";

function nodeFor(legacyType: string, legacyId: string) {
  return get<any>(`SELECT id FROM content_nodes WHERE legacy_type = ? AND legacy_id = ?`, legacyType, legacyId);
}

function ensureNode(row: {
  courseId: string; parentId: string | null; kind: Kind; title: string; position: number;
  payload?: string | null; mediaAssetId?: string | null; assessmentId?: string | null;
  unlockRuleId?: string | null; durationSec?: number | null; isPublished?: number;
  legacyType: string; legacyId: string;
}) {
  const existing = nodeFor(row.legacyType, row.legacyId);
  if (existing) return { id: existing.id, created: false };
  const nodeId = id("nod");
  run(
    `INSERT INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, media_asset_id,
        assessment_id, unlock_rule_id, description, gate_after, is_published, legacy_type, legacy_id, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,'',1,?,?,?,?)`,
    nodeId, row.courseId, row.parentId, row.kind, row.title, row.position,
    row.payload ?? "{}", row.mediaAssetId ?? null, row.assessmentId ?? null, row.unlockRuleId ?? null,
    row.isPublished ?? 1, row.legacyType, row.legacyId, nowIso()
  );
  return { id: nodeId, created: true };
}

function itemKind(item: any): Kind {
  const t = String(item.type ?? "");
  if (t === "video_youtube" || t === "video_file") return "video";
  if (t === "pdf" || t === "image" || t === "analysis_file") return "file";
  if (t === "assessment") {
    const a = item.assessment_id
      ? get<any>(`SELECT kind FROM assessments WHERE id = ?`, item.assessment_id)
      : null;
    return String(a?.kind ?? "") === "exam" ? "exam" : "assignment";
  }
  return "text";
}

function migrateCourse(courseId: string) {
  const units = all<any>(`SELECT * FROM course_units WHERE course_id = ? ORDER BY position`, courseId);
  const stats = { units: 0, lectures: 0, sections: 0, items: 0 };
  let unitPos = 0;
  for (const unit of units) {
    const unitNode = ensureNode({
      courseId, parentId: null, kind: "folder", title: String(unit.title ?? "وحدة"),
      position: ++unitPos, legacyType: "course_unit", legacyId: String(unit.id),
    });
    if (unitNode.created) stats.units++;

    const lectures = all<any>(`SELECT * FROM lectures WHERE unit_id = ? ORDER BY position`, unit.id);
    let lecPos = 0;
    for (const lecture of lectures) {
      const lecNode = ensureNode({
        courseId, parentId: unitNode.id, kind: "folder", title: String(lecture.title ?? "محاضرة"),
        position: ++lecPos, isPublished: Number(lecture.is_published ?? 1),
        legacyType: "lecture", legacyId: String(lecture.id),
      });
      if (lecNode.created) stats.lectures++;

      const sections = all<any>(`SELECT * FROM lecture_sections WHERE lecture_id = ? ORDER BY position`, lecture.id);
      let secPos = 0;
      for (const section of sections) {
        const secNode = ensureNode({
          courseId, parentId: lecNode.id, kind: "folder", title: String(section.title ?? "قسم"),
          position: ++secPos, isPublished: Number(section.is_visible ?? 1),
          unlockRuleId: section.unlock_rule_id ?? null,
          legacyType: "lecture_section", legacyId: String(section.id),
        });
        if (secNode.created) stats.sections++;

        const items = all<any>(`SELECT * FROM content_items WHERE section_id = ? ORDER BY position`, section.id);
        let itemPos = 0;
        for (const item of items) {
          const res = ensureNode({
            courseId, parentId: secNode.id, kind: itemKind(item), title: String(item.title ?? "محتوى"),
            position: ++itemPos, payload: item.payload_json ?? null, mediaAssetId: item.media_asset_id ?? null,
            assessmentId: item.assessment_id ?? null, unlockRuleId: item.unlock_rule_id ?? null,
            durationSec: item.duration_sec ?? null, isPublished: Number(item.is_visible ?? 1),
            legacyType: "content_item", legacyId: String(item.id),
          });
          if (res.created) stats.items++;
        }
      }
    }
  }
  return stats;
}

/** التقدم القديم: content_completions → content_node_completions (مرة واحدة لكل عقدة). */
function migrateCompletions() {
  const rows = all<any>(
    `SELECT cc.user_id, cc.content_item_id, cc.completed_at, n.id AS node_id
       FROM content_completions cc
       JOIN content_nodes n ON n.legacy_type = 'content_item' AND n.legacy_id = cc.content_item_id`
  );
  let created = 0;
  for (const r of rows) {
    const exists = get<any>(`SELECT 1 AS x FROM content_node_completions WHERE user_id = ? AND node_id = ?`, r.user_id, r.node_id);
    if (exists) continue;
    run(`INSERT INTO content_node_completions (id, user_id, node_id, completed_at) VALUES (?,?,?,?)`,
      id("cnc"), r.user_id, r.node_id, r.completed_at ?? nowIso());
    created++;
  }
  return { total: rows.length, created };
}

function main() {
  const courses = all<any>(`SELECT id, title FROM courses`);
  const total = { units: 0, lectures: 0, sections: 0, items: 0 };
  for (const c of courses) {
    const s = migrateCourse(String(c.id));
    total.units += s.units; total.lectures += s.lectures; total.sections += s.sections; total.items += s.items;
    console.log(`  ${c.title}: وحدات ${s.units} · محاضرات ${s.lectures} · أقسام ${s.sections} · عناصر ${s.items}`);
  }
  const done = migrateCompletions();
  console.log(`الإجمالي: ${JSON.stringify(total)}`);
  console.log(`التقدم: ${done.created} من ${done.total}`);
}

main();
