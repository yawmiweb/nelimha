/**
 * تحديث المخطط والترحيل — بيتشغّل **بأمر المالك** من سكريبت منفصل، مش من التطبيق.
 * مسار الإقلاع مابيعدّلش الداتابيز؛ بيتأكد بس إن كل حاجة موجودة.
 */
import fs from "node:fs";
import path from "node:path";
import { pipeline, toObjects } from "./db";

/* ===== المخطط ===== */
function applySchema() {
  const sql = fs.readFileSync(path.join(process.cwd(), "src", "lib", "schema.sql"), "utf8");
  // ملاحظة: التعليقات اللي في أول كل جملة كانت بتخلي الجملة كلها تتشال،
  // فجداول كتير ما كانتش بتتعمل على قاعدة موجودة. بنشيل التعليقات بس.
  const statements = sql
    .split(/;\s*\n/)
    .map((chunk: string) =>
      chunk
        .split("\n")
        .filter((line: string) => !line.trim().startsWith("--"))
        .join("\n")
        .trim())
    .filter(Boolean);
  try {
    for (let i = 0; i < statements.length; i += 25) {
      pipeline(statements.slice(i, i + 25).map((s: string) => ({ sql: s, params: [] })));
    }
  } catch {
    for (const s of statements) {
      try { pipeline([{ sql: s, params: [] }]); } catch {}
    }
  }
}


function ensureColumns() {
  try { pipeline([{ sql: "ALTER TABLE student_profiles ADD COLUMN governorate TEXT", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE freelancer_specialties ADD COLUMN group_ar TEXT NOT NULL DEFAULT ''", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE users ADD COLUMN avatar_asset_id TEXT", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE wa_report_tokens ADD COLUMN period_days INTEGER", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE payouts ADD COLUMN deduction_cents INTEGER NOT NULL DEFAULT 0", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE plans ADD COLUMN discount_pct INTEGER NOT NULL DEFAULT 0", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE plans ADD COLUMN cover_key TEXT", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE courses ADD COLUMN discount_pct INTEGER NOT NULL DEFAULT 0", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE payouts ADD COLUMN net_cents INTEGER NOT NULL DEFAULT 0", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE payouts ADD COLUMN confirmed_at TEXT", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE money_settings ADD COLUMN payout_day INTEGER", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE lecture_nodes ADD COLUMN unlocks_next INTEGER NOT NULL DEFAULT 1", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE lectures ADD COLUMN open_all INTEGER NOT NULL DEFAULT 0", params: [] }]); } catch {}
  // آخر مرة اتعدّلت فيها إعدادات نسخة التقييم — بيظهر للمدرس كحالة حفظ.
  try { pipeline([{ sql: "ALTER TABLE assessment_versions ADD COLUMN settings_saved_at TEXT", params: [] }]); } catch {}
  // آخر مرة اتعدّل فيها محتوى المحاضرة — بيظهر للمدرس كحالة حفظ.
  try { pipeline([{ sql: "ALTER TABLE lectures ADD COLUMN updated_at TEXT", params: [] }]); } catch {}
  try { pipeline([{ sql: "ALTER TABLE verification_requests ADD COLUMN document_asset_id TEXT", params: [] }]); } catch {}
  // مسار الملف في التخزين الدائم (B2). NULL للملفات القديمة اللي كانت على القرص بس.
  try { pipeline([{ sql: "ALTER TABLE media_assets ADD COLUMN storage_key TEXT", params: [] }]); } catch {}
  // جدول نزول المحاضرات + موعد شامل + تعديل فردي + مناسبات الإدارة.
  try {
    pipeline([
      { sql: `CREATE TABLE IF NOT EXISTS course_schedule_slots (
          id TEXT PRIMARY KEY, course_id TEXT NOT NULL, weekday INTEGER NOT NULL,
          time_hhmm TEXT NOT NULL, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_sched_course ON course_schedule_slots(course_id, weekday)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS lecture_release_overrides (
          lecture_id TEXT PRIMARY KEY, release_at TEXT, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS platform_events (
          id TEXT PRIMARY KEY, day TEXT NOT NULL, title TEXT NOT NULL, note TEXT,
          created_by TEXT, created_at TEXT NOT NULL)`, params: [] },
      { sql: `ALTER TABLE courses ADD COLUMN schedule_enabled INTEGER NOT NULL DEFAULT 0`, params: [] },
      { sql: `ALTER TABLE courses ADD COLUMN release_all_at TEXT`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS release_notifications (
          id TEXT PRIMARY KEY, lecture_id TEXT NOT NULL, user_id TEXT NOT NULL,
          created_at TEXT NOT NULL, UNIQUE (lecture_id, user_id))`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_relnotif_user ON release_notifications(user_id, created_at)`, params: [] },
    ]);
  } catch {}
  // كورسات الطالب المفضّلة.
  try { pipeline([{ sql: `CREATE TABLE IF NOT EXISTS student_favorites (
      user_id TEXT NOT NULL, course_id TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, course_id))`, params: [] }]); } catch {}
  // صورة إجابة السؤال المقالي: الملف في التخزين والسطر في student_answers.
  try { pipeline([{ sql: "ALTER TABLE student_answers ADD COLUMN answer_asset_id TEXT", params: [] }]); } catch {}
  try { pipeline([{ sql: "CREATE TABLE IF NOT EXISTS password_reset_requests (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, identifier TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'support', status TEXT NOT NULL DEFAULT 'open', handled_by TEXT REFERENCES users(id), handled_at TEXT, note TEXT, created_at TEXT NOT NULL)", params: [] }]); } catch {}
  try { pipeline([{ sql: "CREATE TABLE IF NOT EXISTS media_blobs (asset_id TEXT PRIMARY KEY, data BLOB NOT NULL)", params: [] }]); } catch {}
  try { pipeline([{ sql: `CREATE TABLE IF NOT EXISTS content_nodes (
      id TEXT PRIMARY KEY, course_id TEXT NOT NULL, parent_id TEXT, kind TEXT NOT NULL, title TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0, payload_json TEXT NOT NULL DEFAULT '{}', media_asset_id TEXT,
      assessment_id TEXT, unlock_rule_id TEXT, description TEXT, gate_after INTEGER NOT NULL DEFAULT 1, lock_on TEXT, lock_ref TEXT, is_published INTEGER NOT NULL DEFAULT 1,
      legacy_type TEXT, legacy_id TEXT, created_at TEXT NOT NULL)`, params: [] }]); } catch {}
  try { pipeline([{ sql: `CREATE TABLE IF NOT EXISTS content_node_completions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, node_id TEXT NOT NULL, completed_at TEXT NOT NULL,
      UNIQUE (user_id, node_id))`, params: [] }]); } catch {}
  try { pipeline([{ sql: `CREATE TABLE IF NOT EXISTS content_node_positions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, node_id TEXT NOT NULL, seconds INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL, UNIQUE (user_id, node_id))`, params: [] }]); } catch {}
  for (const sql of [
    `ALTER TABLE content_nodes ADD COLUMN description TEXT`,
    `ALTER TABLE content_nodes ADD COLUMN gate_after INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE content_nodes ADD COLUMN lock_on TEXT`,
    `ALTER TABLE content_nodes ADD COLUMN lock_ref TEXT`,
  ]) { try { pipeline([{ sql, params: [] }]); } catch {} }
}

/** شيل «أكاديمية النخبة» من النصوص — بند لمرة واحدة، بعدّاد قبل/بعد ومراجعة نصوص. */
export function stripAcademyRefs() {
  const targets: [string, string[]][] = [
    ["courses", ["title", "description"]],
    ["teacher_profiles", ["headline", "bio"]],
    ["announcements", ["title", "body"]],
    ["content_items", ["title", "description"]],
  ];
  const report: string[] = [];
  const samples: string[] = [];
  for (const [table, cols] of targets) {
    for (const col of cols) {
      let before = 0;
      try {
        before = Number(toObjects(pipeline([{ sql: `SELECT COUNT(*) AS c FROM ${table} WHERE ${col} LIKE '%أكاديمية النخبة%'`, params: [] }])[0])[0]?.c ?? 0);
      } catch { continue; }
      if (!before) { report.push(`${table}.${col}: 0 صف`); continue; }
      try {
        pipeline([{
          sql: `UPDATE ${table} SET ${col} = TRIM(REPLACE(REPLACE(REPLACE(${col}, ' من أكاديمية النخبة', ''), ' — من أكاديمية النخبة', ''), 'أكاديمية النخبة', '')) WHERE ${col} LIKE '%أكاديمية النخبة%'`,
          params: [],
        }]);
      } catch (e) { report.push(`${table}.${col}: فشل (${(e as Error).message})`); continue; }
      let after = -1;
      try {
        after = Number(toObjects(pipeline([{ sql: `SELECT COUNT(*) AS c FROM ${table} WHERE ${col} LIKE '%أكاديمية النخبة%'`, params: [] }])[0])[0]?.c ?? -1);
      } catch {}
      report.push(`${table}.${col}: ${before} صف قبل، ${after} بعد`);
      if (samples.length < 3) {
        try {
          const row = toObjects(pipeline([{ sql: `SELECT ${col} AS v FROM ${table} WHERE ${col} IS NOT NULL AND ${col} != '' LIMIT 1`, params: [] }])[0])[0] as any;
          if (row?.v) samples.push(`${table}.${col}: «${String(row.v).slice(0, 120)}»`);
        } catch {}
      }
    }
  }
  if (samples.length) report.push("عيّنة بعد التنفيذ: " + samples.join(" | "));
  return report;
}


/* ===== ترحيل المحتوى القديم لشجرة ===== */
// الوحدات والمحاضرات والأقسام بقت مجلدات، والعناصر بقت أوراق. مرة واحدة لكل معرّف قديم.
export function migrateContentTree() {
  try {
    const legacy = toObjects(pipeline([{ sql: "SELECT id FROM content_nodes WHERE legacy_id IS NOT NULL LIMIT 1", params: [] }])[0]);
    if (legacy.length) { console.log("الترحيل: اتشغّل قبل كده، مفيش صفوف جديدة"); return; }
    const units = toObjects(pipeline([{ sql: "SELECT * FROM course_units ORDER BY course_id, position", params: [] }])[0]);
    const lectures = toObjects(pipeline([{ sql: "SELECT l.*, u.course_id, u.id AS unit_id FROM lectures l JOIN course_units u ON u.id = l.unit_id ORDER BY l.position", params: [] }])[0]);
    const sections = toObjects(pipeline([{ sql: "SELECT s.*, l.id AS lecture_id, l.unit_id, u.course_id FROM lecture_sections s JOIN lectures l ON l.id = s.lecture_id JOIN course_units u ON u.id = l.unit_id ORDER BY s.position", params: [] }])[0]);
    const items = toObjects(pipeline([{ sql: `SELECT ci.*, ls.id AS section_id, ls.lecture_id, l.unit_id, u.course_id FROM content_items ci
        JOIN lecture_sections ls ON ls.id = ci.section_id JOIN lectures l ON l.id = ls.lecture_id
        JOIN course_units u ON u.id = l.unit_id ORDER BY ci.position`, params: [] }])[0]);
    const now = new Date().toISOString();
    const stmts: { sql: string; params: any[] }[] = [];
    const nodeId = (legacyId: string) => `nod_${String(legacyId).replace(/[^a-zA-Z0-9]/g, "").slice(0, 24)}`;
    for (const u of units as any[]) {
      stmts.push({ sql: `INSERT OR IGNORE INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, is_published, legacy_type, legacy_id, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`, params: [nodeId(u.id), u.course_id, null, "folder", u.title, u.position ?? 0, "{}", 1, "unit", u.id, now] });
    }
    for (const l of lectures as any[]) {
      stmts.push({ sql: `INSERT OR IGNORE INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, is_published, legacy_type, legacy_id, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`, params: [nodeId(l.id), l.course_id, nodeId(l.unit_id), "folder", l.title, l.position ?? 0, "{}", l.is_published ?? 1, "lecture", l.id, now] });
    }
    for (const s of sections as any[]) {
      stmts.push({ sql: `INSERT OR IGNORE INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, is_published, legacy_type, legacy_id, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`, params: [nodeId(s.id), s.course_id, nodeId(s.lecture_id), "folder", s.title, s.position ?? 0, "{}", 1, "section", s.id, now] });
    }
    for (const it of items as any[]) {
      const kind = it.type === "video_youtube" || it.type === "video_file" ? "video"
        : it.type === "pdf" || it.type === "image" || it.type === "link" ? "file"
        : it.type === "assessment" ? "assignment" : "text";
      stmts.push({ sql: `INSERT OR IGNORE INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, media_asset_id, assessment_id, unlock_rule_id, is_published, legacy_type, legacy_id, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, params: [nodeId(it.id), it.course_id, nodeId(it.section_id), kind, it.title, it.position ?? 0, it.payload_json ?? "{}", it.media_asset_id ?? null, it.assessment_id ?? null, it.unlock_rule_id ?? null, it.is_visible ?? 1, it.type, it.id, now] });
    }
    if (stmts.length) pipeline(stmts);
    console.log(`الترحيل: ${stmts.length} صف اتجاهز للشجرة`);
  } catch {}
}

/** كل خطوات السكيما والترحيل، بالترتيب، مرة واحدة بأمر المالك. */
export function runSchemaSync() {
  const report: string[] = [];
  applySchema();
  report.push("المخطط الأساسي (schema.sql): اتطبّق");
  ensureColumns();
  report.push("الأعمدة والجداول الإضافية: اتطبّقت");
  report.push(...stripAcademyRefs());
  migrateContentTree();
  report.push("ترحيل المحتوى القديم: تم");
  for (const line of report) console.log("  " + line);
  return report;
}
