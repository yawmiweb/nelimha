import { AsyncLocalStorage } from "node:async_hooks";
import { execFileSync } from "node:child_process";
import { Worker } from "node:worker_threads";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

/**
 * قاعدة البيانات على Turso عبر HTTP، والقراءة والكتابة كلها بتروح للسحابة على طول.
 * الاستضافة المجانية ماعندهاش قرص ثابت، فأي حاجه بتتكتب محليًا بتضيع مع النشر.
 * بنستخدم curl بشكل متزامن عشان نفضل على نفس واجهة all/get/run المستخدمة في كل الصفحات.
 */

const URL_BASE = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const TOKEN = process.env.TURSO_AUTH_TOKEN ?? "";
// وجود العنوان والتوكن كفاية. مفيش سبب إن علامة TURSO_ENABLED تقدر توقف
// الاتصال بقاعدة البيانات المستضافة في التشغيل.
const REMOTE = Boolean(URL_BASE && TOKEN);
const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nelimha.db");

declare global {
  // eslint-disable-next-line no-var
  var __nelimha_ready: boolean | undefined;
}

type Cell = { type: string; value?: string; base64?: string };

function argOf(v: any): Cell {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "number") return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: String(v) };
  if (typeof v === "boolean") return { type: "integer", value: v ? "1" : "0" };
  if (v instanceof Uint8Array || Buffer.isBuffer(v)) return { type: "blob", base64: Buffer.from(v as any).toString("base64") };
  return { type: "text", value: String(v) };
}

function valueOf(cell: Cell | undefined): any {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") return Number(cell.value);
  if (cell.type === "blob") return Buffer.from(cell.base64 ?? "", "base64");
  return cell.value ?? null;
}

type RemoteResult = { cols: { name: string }[]; rows: Cell[][]; affected_row_count?: number; last_insert_rowid?: string | null };

/* ===== الاتصال: عملية واحدة دائمة بدل عملية curl لكل استعلام ===== */
/**
 * قبل كده كان كل استعلام بيفتح عملية curl جديدة، وده معناه اتصال TCP
 * ومصافحة TLS كاملة مع Turso لكل استعلام على حدة. صفحة الإدارة فيها عشرات
 * الاستعلامات، فالثمن كان بيتجمع لثواني.
 * دلوقتي: worker واحد بيفضل عايش وبيفتح اتصال دائم (keep-alive)، والـmain
 * بيكلّمه بشكل متزامن عن طريق SharedArrayBuffer + Atomics، فالواجهة
 * (all/get/run) فضلت زي ما هي بالحرف.
 * أي حالة مش متوقعة (رد أكبر من البافر، خطأ شبكة، مهلة) بترجع لمسار curl
 * القديم، فالسلوك ما بيتغيرش أبدًا.
 */
const RESP_CAP = 8 * 1024 * 1024;
const WORKER_SRC = `
const { parentPort, workerData } = require("node:worker_threads");
const ctrl = new Int32Array(workerData.sab, 0, 4);
const buf = new Uint8Array(workerData.sab, 16, workerData.cap);
const enc = new TextEncoder();
parentPort.on("message", async (m) => {
  try {
    const res = await fetch(m.url, { method: "POST", headers: m.headers, body: m.body });
    const txt = await res.text();
    const bytes = enc.encode(txt);
    if (bytes.length > buf.length) { Atomics.store(ctrl, 0, 3); Atomics.notify(ctrl, 0); return; }
    buf.set(bytes);
    Atomics.store(ctrl, 1, bytes.length);
    Atomics.store(ctrl, 0, 1);
    Atomics.notify(ctrl, 0);
  } catch (e) {
    Atomics.store(ctrl, 0, 2);
    Atomics.notify(ctrl, 0);
  }
});
`;
let dbWorker: Worker | null = null;
let dbCtrl: Int32Array | null = null;
let dbBuf: Uint8Array | null = null;

function ensureWorker() {
  if (dbWorker) return true;
  try {
    const sab = new SharedArrayBuffer(16 + RESP_CAP);
    dbCtrl = new Int32Array(sab, 0, 4);
    dbBuf = new Uint8Array(sab, 16, RESP_CAP);
    dbWorker = new Worker(WORKER_SRC, { eval: true, workerData: { sab, cap: RESP_CAP } });
    dbWorker.unref();
    dbWorker.on("error", () => { dbWorker = null; });
    return true;
  } catch {
    dbWorker = null;
    return false;
  }
}

/** بينفّذ الطلب على العملية الدائمة. بيرجع النص، أو null لو لازم نرجع لـcurl. */
function fetchViaWorker(body: string, timeoutMs: number): string | null {
  if (!ensureWorker() || !dbCtrl || !dbBuf || !dbWorker) return null;
  const ctrl = dbCtrl;
  const buf = dbBuf;
  Atomics.store(ctrl, 0, 0);
  Atomics.store(ctrl, 1, 0);
  try {
    dbWorker.postMessage({
      url: `${URL_BASE}/v2/pipeline`,
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body,
    });
  } catch {
    dbWorker = null;
    return null;
  }
  const waited = Atomics.wait(ctrl, 0, 0, timeoutMs);
  if (waited !== "ok") return null;
  const state = Atomics.load(ctrl, 0);
  if (state !== 1) return null;
  const len = Atomics.load(ctrl, 1);
  return Buffer.from(buf.subarray(0, len)).toString("utf8");
}

/** المسار القديم (curl): بيفضل كخطة بديلة مضمونة. */
function fetchViaCurl(body: string, big: boolean): string {
  const tmp = big ? path.join(os.tmpdir(), `nelimha-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`) : null;
  try {
    if (tmp) fs.writeFileSync(tmp, body);
    return execFileSync(
      "curl",
      [
        "-sS", "--max-time", big ? "90" : "15", "-X", "POST", `${URL_BASE}/v2/pipeline`,
        "-H", `Authorization: Bearer ${TOKEN}`,
        "-H", "Content-Type: application/json",
        "--data-binary", tmp ? `@${tmp}` : body,
      ],
      { maxBuffer: 64 * 1024 * 1024 }
    ).toString();
  } finally {
    if (tmp) { try { fs.unlinkSync(tmp); } catch {} }
  }
}

function pipeline(statements: { sql: string; params: any[] }[]): RemoteResult[] {
  if (!REMOTE) throw new Error("TURSO_DATABASE_URL / TURSO_AUTH_TOKEN غير مضبوطين");
  const body = JSON.stringify({
    requests: [
      ...statements.map((s) => ({ type: "execute", stmt: { sql: s.sql, args: s.params.map(argOf) } })),
      { type: "close" },
    ],
  });
  const big = Buffer.byteLength(body) > 60000;
  const out = fetchViaWorker(body, big ? 90000 : 15000) ?? fetchViaCurl(body, big);
  let parsed: any;
  try {
    parsed = JSON.parse(out);
  } catch {
    throw new Error(`رد غير متوقع من Turso: ${out.slice(0, 200)}`);
  }
  const results: RemoteResult[] = [];
  for (const item of parsed.results ?? []) {
    if (item?.type === "error") throw new Error(item.error?.message ?? "خطأ في Turso");
    const res = item?.response?.result;
    if (res) results.push(res);
  }
  return results;
}

function toObjects(res: RemoteResult | undefined): any[] {
  if (!res) return [];
  const cols = (res.cols ?? []).map((c) => c.name);
  return (res.rows ?? []).map((row) => {
    const obj: any = {};
    cols.forEach((c, i) => { obj[c] = valueOf(row[i]); });
    return obj;
  });
}

/* ===== النسخة المحلية (للتطوير أو لو Turso مش مضبوط) ===== */
let local: any = null;
function localDb(): any {
  if (local) return local;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Database = require("libsql");
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  local = new Database(DB_PATH);
  local.pragma("busy_timeout = 15000");
  return local;
}

/* ===== المخطط ===== */
function applySchema() {
  const sql = fs.readFileSync(path.join(process.cwd(), "src", "lib", "schema.sql"), "utf8");
  // ملاحظة: التعليقات اللي في أول كل جملة كانت بتخلي الجملة كلها تتشال،
  // فجداول كتير ما كانتش بتتعمل على قاعدة موجودة. بنشيل التعليقات بس.
  const statements = sql
    .split(/;\s*\n/)
    .map((chunk) =>
      chunk
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim())
    .filter(Boolean);
  try {
    for (let i = 0; i < statements.length; i += 25) {
      pipeline(statements.slice(i, i + 25).map((s) => ({ sql: s, params: [] })));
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
  try { pipeline([{ sql: "ALTER TABLE verification_requests ADD COLUMN document_asset_id TEXT", params: [] }]); } catch {}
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

/* ===== عزل النسخة التجريبية ===== */
// الحسابات المزروعة بتتعلّم كـ demo على مستوى البيانات (مش بالاسم)،
// وجلسة demo بتشوف بيانات demo بس. ومستند الهوية التجريبي بيتزرع مرة واحدة.
const DEMO_USER_IDS = ["usr_student", "usr_student2", "usr_student3", "usr_teacher", "usr_teacher2", "usr_parent", "usr_admin", "usr_support", "usr_team", "usr_academy"];
const DEMO_PDF = [
  "%PDF-1.4",
  "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
  "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
  "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 260]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj",
  "4 0 obj<</Length 120>>stream",
  "BT /F1 18 Tf 40 170 Td (SAMPLE DOCUMENT) Tj ET",
  "BT /F1 11 Tf 40 140 Td (Demo only - not a real ID.) Tj ET",
  "BT /F1 11 Tf 40 120 Td (Generated placeholder for testing.) Tj ET",
  "endstream endobj",
  "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj",
  "trailer<</Root 1 0 R>>",
  "%%EOF",
].join("\n");

/**
 * الأكاديمية اتشالت بقرار المالك، فأي اسم كورس لسه شايل «أكاديمية النخبة»
 * بيتنضف مرة واحدة وبشكل متكرر الأمان (idempotent).
 */
function ensureNoAcademyRefs() {
  // الأكاديمية اتشالت بقرار المالك، فمفيش أي نص مخزّن على المنصة يذكرها:
  // العنوان والوصف والبايو والإعلانات. التنضيف متكرر الأمان ومش بيمس أي نص تاني.
  const strip = (table: string, cols: string[]) =>
    cols.map((col) => ({
      sql: `UPDATE ${table} SET ${col} = TRIM(REPLACE(REPLACE(REPLACE(${col}, ' من أكاديمية النخبة', ''), ' — من أكاديمية النخبة', ''), 'أكاديمية النخبة', '')) WHERE ${col} LIKE '%أكاديمية النخبة%'`,
      params: [],
    }));
  try {
    pipeline([
      ...strip("courses", ["title", "description"]),
      ...strip("teacher_profiles", ["headline", "bio"]),
      ...strip("announcements", ["title", "body"]),
      ...strip("content_items", ["title", "description"]),
    ]);
  } catch {}
}

function ensureDemoIsolation() {
  const now = new Date().toISOString();
  const pdf = Buffer.from(DEMO_PDF, "latin1");
  try {
    pipeline([
      { sql: "ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0", params: [] },
    ]);
  } catch {}
  try {
    pipeline([
      { sql: `UPDATE users SET is_demo = 1 WHERE id IN (${DEMO_USER_IDS.map(() => "?").join(",")})`, params: DEMO_USER_IDS },
      {
        sql: `INSERT OR IGNORE INTO media_assets (id, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, original_name, created_at)
              VALUES ('ast_demo_sample', 'usr_admin', 'pdf', 'private', NULL, '/demo/sample.pdf', 'application/pdf', ?, 'نموذج مستند تجريبي.pdf', ?)`,
        params: [pdf.length, now],
      },
      { sql: `INSERT OR REPLACE INTO media_blobs (asset_id, data) VALUES ('ast_demo_sample', ?)`, params: [pdf] },
      {
        sql: `UPDATE verification_requests SET document_asset_id = 'ast_demo_sample'
              WHERE status = 'pending' AND (document_asset_id IS NULL OR document_asset_id = '')
              AND user_id IN (SELECT id FROM users WHERE is_demo = 1)`,
        params: [],
      },
    ]);
  } catch {}
  // دور الأكاديمية اتشال من المنصة: بنشيل الحساب التجريبي من كل جدول بيشاور عليه.
  // البحث عن الجداول في محاولة لوحده، والحذف في محاولة لكل جدول، عشان أي فشل
  // في خطوة مايمنعش الباقي.
  let refs: { t: string; c: string }[] = [];
  try {
    refs = toObjects(
      pipeline([
        {
          sql: `SELECT m.name AS t, p.name AS c FROM sqlite_master m JOIN pragma_table_info(m.name) p
                WHERE m.type = 'table' AND p.name IN ('user_id','owner_user_id','actor_id','student_user_id',
                'teacher_user_id','academy_user_id','reviewer_id','reviewed_by','handled_by','sender_id','uploaded_by')`,
          params: [],
        },
      ])[0]
    ) as { t: string; c: string }[];
  } catch { refs = []; }
  const fallback: [string, string][] = [
    ["user_roles", "user_id"], ["academy_members", "academy_user_id"], ["academy_branches", "academy_user_id"],
    ["academy_profiles", "user_id"], ["verification_requests", "user_id"], ["sessions", "user_id"],
    ["courses", "academy_user_id"], ["enrollments", "student_user_id"], ["media_assets", "owner_user_id"],
  ];
  const pairs: [string, string][] = [...refs.map((r) => [r.t, r.c] as [string, string]), ...fallback];
  for (const [t, c] of pairs) {
    try { pipeline([{ sql: `DELETE FROM "${t}" WHERE "${c}" = 'usr_academy'`, params: [] }]); } catch {}
  }
  try { pipeline([{ sql: "DELETE FROM users WHERE id = 'usr_academy'", params: [] }]); } catch {}
  try { pipeline([{ sql: "DELETE FROM roles WHERE key = 'academy'", params: [] }]); } catch {}
}

/* ===== ترحيل المحتوى القديم لشجرة ===== */
// الوحدات والمحاضرات والأقسام بقت مجلدات، والعناصر بقت أوراق. مرة واحدة لكل معرّف قديم.
function ensureContentTree() {
  try {
    const legacy = toObjects(pipeline([{ sql: "SELECT id FROM content_nodes WHERE legacy_id IS NOT NULL LIMIT 1", params: [] }])[0]);
    if (legacy.length) return;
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
  } catch {}
}

/** شجرة الدرس التجريبية بالشكل اللي صاحبه طلبه: مجلدات جوه مجلدات، وقفل على حل الواجب والامتحان. */
function ensureDemoTree() {
  try {
    const COURSE = "crs_ae6898d60c1e46a98f5465";
    const course = toObjects(pipeline([{ sql: "SELECT * FROM courses WHERE id = ?", params: [COURSE] }])[0])[0] as any;
    if (!course) return;
    // المجلدات الفاضية اللي فضلت من الشكل القديم بتتشال دايمًا
    try { pipeline([{ sql: "DELETE FROM content_nodes WHERE id IN ('nod_demo_l2','nod_demo_u2')", params: [] }]); } catch {}
    const have = toObjects(pipeline([{ sql: "SELECT COUNT(*) AS c FROM content_nodes WHERE id LIKE 'nod_demo%'", params: [] }])[0])[0] as any;
    if ((have?.c ?? 0) >= 17) return;
    const vid = toObjects(pipeline([{ sql: "SELECT payload_json FROM content_nodes WHERE course_id = ? AND kind = 'video' ORDER BY created_at LIMIT 1", params: [COURSE] }])[0])[0] as any;
    const pdf = toObjects(pipeline([{ sql: "SELECT * FROM media_assets WHERE course_id = ? AND original_name = 'demo-lecture.pdf' LIMIT 1", params: [COURSE] }])[0])[0] as any;
    let videoPayload = "{}";
    try { const u = JSON.parse(vid?.payload_json ?? "{}"); if (u?.url) videoPayload = JSON.stringify({ url: u.url }); } catch {}
    const now = new Date().toISOString();
    const teacherId = course.teacher_user_id;
    const stmts: { sql: string; params: any[] }[] = [];

    const solPdfId = "med_demohlsol";
    if (pdf) {
      stmts.push({ sql: `INSERT OR IGNORE INTO media_assets (id, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, original_name, page_count, parent_asset_id, created_at)
        SELECT ?, owner_user_id, kind, access_policy, course_id, storage_path, mime, byte_size, ?, page_count, id, ? FROM media_assets WHERE id = ?`,
        params: [solPdfId, "حل التمارين.pdf", now, pdf.id] });
    }

    const mkAssessment = (asmId: string, verId: string, title: string, kind: string, stems: string[]) => {
      stmts.push({ sql: `INSERT OR IGNORE INTO assessments (id, course_id, teacher_user_id, lecture_id, title, description, kind, template_key, status, created_at, published_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`, params: [asmId, COURSE, teacherId, null, title, "", kind, "classic", "published", now, now] });
      stmts.push({ sql: `INSERT OR IGNORE INTO assessment_versions (id, assessment_id, version_no, settings_json, note, created_by, created_at)
        VALUES (?,?,?,?,?,?,?)`, params: [verId, asmId, 1, JSON.stringify({ attempts_allowed: 2, pass_percent: 60 }), "النسخة الأولى", teacherId, now] });
      stmts.push({ sql: `UPDATE assessments SET current_version_id = ? WHERE id = ?`, params: [verId, asmId] });
      stems.forEach((stem, i) => {
        stmts.push({ sql: `INSERT OR IGNORE INTO assessment_questions (id, version_id, position, type, source_kind, options_json, points, stem_text, correct_key)
          VALUES (?,?,?,?,?,?,?,?,?)`, params: [`qst_${asmId.slice(4)}_${i + 1}`, verId, i + 1, "single", "text", JSON.stringify(["أ", "ب", "ج", "د"]), 1, stem, "a"] });
      });
    };
    mkAssessment("asm_demowajib", "asv_demowajib", "واجب المحاضرة الأولى", "homework", [
      "القانون التاني لنيوتن بيربط القوة بالتسارع إزاي؟",
      "لو الكتلة اتضاعفت والقوة ثابتة، التسارع بيحصل له إيه؟",
    ]);
    mkAssessment("asm_demoexam", "asv_demoexam", "امتحان الشهر", "exam", [
      "وحدة قياس القوة في النظام الدولي هي؟",
      "الجسم الساكن يفضل ساكن لحد ما تأثر عليه قوة محصلة، ده قانون؟",
    ]);

    const node = (nid: string, parent: string | null, kind: string, title: string, pos: number,
      extra: { payload?: string; asset?: string | null; asm?: string | null; lockOn?: string | null; lockRef?: string | null } = {}) => {
      stmts.push({ sql: `INSERT OR IGNORE INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, media_asset_id, assessment_id, lock_on, lock_ref, is_published, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        params: [nid, COURSE, parent, kind, title, pos, extra.payload ?? "{}", extra.asset ?? null, extra.asm ?? null, extra.lockOn ?? null, extra.lockRef ?? null, 1, now] });
    };

    node("nod_demo_u1", null, "folder", "الوحدة الأولى", 1);
    node("nod_demo_l1", "nod_demo_u1", "folder", "المحاضرة الأولى", 1);
    node("nod_demo_sharh", "nod_demo_l1", "folder", "الشرح", 1);
    node("nod_demo_sharh_v1", "nod_demo_sharh", "video", "فيديو الشرح", 1, { payload: videoPayload });
    node("nod_demo_sharh_f1", "nod_demo_sharh", "file", "ملخص المحاضرة", 2, { asset: pdf?.id ?? null });
    node("nod_demo_sharh_v2", "nod_demo_sharh", "video", "فيديو مثال محلول", 3, { payload: videoPayload });
    node("nod_demo_tatbiq", "nod_demo_l1", "folder", "التطبيق التفاعلي", 2);
    node("nod_demo_tatbiq_v1", "nod_demo_tatbiq", "video", "فيديو التطبيق", 1, { payload: videoPayload });
    node("nod_demo_tatbiq_f1", "nod_demo_tatbiq", "file", "ورقة التطبيق", 2, { asset: pdf?.id ?? null });
    node("nod_demo_wagib", "nod_demo_l1", "folder", "الواجب", 3);
    node("nod_demo_hw", "nod_demo_wagib", "assignment", "واجب المحاضرة الأولى", 1, { asm: "asm_demowajib" });
    node("nod_demo_hw_v", "nod_demo_wagib", "video", "فيديو حل الواجب", 2, { payload: videoPayload, lockOn: "submitted", lockRef: "nod_demo_hw" });
    node("nod_demo_hw_f", "nod_demo_wagib", "file", "ملف حل الواجب", 3, { asset: pdf ? solPdfId : null, lockOn: "submitted", lockRef: "nod_demo_hw" });
    node("nod_demo_emtehan", "nod_demo_l1", "folder", "الامتحان", 4);
    node("nod_demo_exam", "nod_demo_emtehan", "exam", "امتحان الشهر", 1, { asm: "asm_demoexam" });
    node("nod_demo_exam_v", "nod_demo_emtehan", "video", "فيديو حل الامتحان", 2, { payload: videoPayload, lockOn: "submitted", lockRef: "nod_demo_exam" });
    node("nod_demo_exam_f", "nod_demo_emtehan", "file", "ملف حل الامتحان", 3, { asset: pdf ? solPdfId : null, lockOn: "submitted", lockRef: "nod_demo_exam" });

    // الطالب التجريبي مسجّل في الكورس عشان المعاينة تبقى من جلسة طالب حقيقية
    stmts.push({ sql: `INSERT OR IGNORE INTO enrollments (id, course_id, student_user_id, status, source, starts_at, created_at)
      SELECT 'enr_demophys', ?, id, 'active', 'demo', ?, ? FROM users WHERE phone = '01000000001'`,
      params: [COURSE, now, now] });

    // كل جملة لوحدها: لو واحدة فشلت الباقي بيكمّل
    for (const st of stmts) { try { pipeline([st]); } catch {} }
  } catch {}
}

/**
 * طالب ديمو فاضي (مش مشترك في أي كورس) عشان حالة «حد الطلاب» تبقى قابلة للاختبار:
 * المدرس على حد طلاب معيّن، والطالب ده مش من طلابه، فتأكيد اشتراكه لازم يتقفل.
 * بيانات ديمو صريحة (is_demo = 1) وبتتشال مع باقي الديمو قبل الإطلاق.
 */
function ensureDemoLimitStudent() {
  try {
    const have = toObjects(pipeline([{ sql: "SELECT 1 AS ok FROM users WHERE id = 'usr_demo_limit'", params: [] }])[0])[0] as any;
    if (have?.ok) return;
    const now = new Date().toISOString();
    pipeline([
      {
        sql: `INSERT OR IGNORE INTO users (id, phone, email, password_hash, full_name, status, created_at, is_demo)
              SELECT 'usr_demo_limit', '01000000077', 'limit.demo@demo.nelimha.app', password_hash, 'طالب ديمو — حد الخطة', 'active', ?, 1
              FROM users WHERE id = 'usr_student'`,
        params: [now],
      },
      { sql: `INSERT OR IGNORE INTO user_roles (user_id, role) VALUES ('usr_demo_limit', 'student')`, params: [] },
    ]);
  } catch {}
}

function ensureLatinDigits() {
  // أرقام هندية متخزّنة في نصوص المستخدمين (اسم كورس، عنوان، ملاحظة) بتتحوّل
  // مرة واحدة في الداتابيز نفسها. بيان UPDATE واحد لكل عمود (REPLACE متداخل)،
  // مش استعلام لكل صف — الطريقة التانية كانت بتوقّف أول طلب.
  try {
    if (get<any>(`SELECT value FROM app_settings WHERE key = 'digits.latin_v2'`)) return;
  } catch { return; }
  const pairs: [string, string][] = [
    ["٠", "0"], ["١", "1"], ["٢", "2"], ["٣", "3"], ["٤", "4"],
    ["٥", "5"], ["٦", "6"], ["٧", "7"], ["٨", "8"], ["٩", "9"],
    ["٪", "%"], ["٫", "."], ["٬", ","],
  ];
  const expr = (col: string) => pairs.reduce((acc, [a, b]) => `REPLACE(${acc}, '${a}', '${b}')`, col);
  const targets: [string, string][] = [
    ["users", "full_name"],
    ["teacher_profiles", "display_name"], ["teacher_profiles", "headline"], ["teacher_profiles", "bio"],
    ["courses", "title"], ["courses", "description"],
    ["content_items", "title"], ["content_nodes", "title"], ["content_nodes", "description"],
    ["lecture_sections", "title"], ["assessments", "title"],
    ["wallet_methods", "label"], ["wallet_methods", "account_value"], ["wallet_methods", "instructions"],
    ["teacher_payment_methods", "account_value"], ["teacher_payment_methods", "instructions"],
    ["plans", "name_ar"], ["plans", "note"],
    ["governorates", "name_ar"],
    ["freelancer_specialties", "name_ar"], ["freelancer_specialties", "group_ar"],
    ["wa_presets", "name"], ["wa_campaigns", "title"], ["wa_campaigns", "message_body"],
  ];
  // كل التحديثات في رحلة واحدة لقاعدة البيانات (pipeline)، مش استعلام لكل عمود.
  const stmts = targets.map(([table, col]) => ({
    sql: `UPDATE ${table} SET ${col} = ${expr(col)} WHERE ${col} GLOB '*[\u0660-\u0669\u066A]*'`,
    params: [],
  }));
  try { pipeline(stmts); } catch {}
  try {
    run(`INSERT INTO app_settings (key, value) VALUES ('digits.latin_v2', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, nowIso());
  } catch {}
}

function ready() {
  if (global.__nelimha_ready) return;
  if (REMOTE) {
    applySchema();
    ensureColumns();
    ensureContentTree();
    ensureDemoTree();
    ensureDemoIsolation();
    ensureDemoLimitStudent();
    ensureNoAcademyRefs();
    ensureLatinDigits();
  }
  global.__nelimha_ready = true;
}

/* ===== الواجهة المستخدمة في كل الصفحات ===== */
export const db: any = {
  get remote() { return REMOTE; },
  // سكربت البذور بيستخدم db.pragma زي أي كلاينت SQLite عادي.
  // على Turso مفيش pragma، فبنطنشها؛ محليًا بننفذها على الملف.
  pragma(sql: string) {
    if (!REMOTE) localDb().pragma(sql);
  },
};

/* ===== كاش قراءة قصير: كل استعلام = عملية curl + رحلة لـ Turso،
   فتكرار نفس الاستعلام في نفس الصفحة كان بيكلّف ثواني. الكاش بيتفضى مع أي كتابة. ===== */
const READ_TTL_MS = 15000;
const readCache = new Map<string, { t: number; v: any }>();
function cacheKey(sql: string, params: any[]) {
  return params.length ? `${sql}\u0000${JSON.stringify(params)}` : sql;
}
function cacheGet<T>(k: string): T | undefined {
  const hit = readCache.get(k);
  if (!hit) return undefined;
  if (Date.now() - hit.t > READ_TTL_MS) { readCache.delete(k); return undefined; }
  return hit.v as T;
}
function cacheSet(k: string, v: any) {
  if (readCache.size > 4000) readCache.clear();
  readCache.set(k, { t: Date.now(), v });
}
export function cacheClear() { readCache.clear(); }

/* ===== تسجيل الاستعلامات: بنشغّل حساب الصفحة مرة بدون شبكة (بنسجّل كل استعلام)،
   بعدها بنجيبهم كلهم في طلب واحد ونحطّهم في الكاش، وبعدها الحساب الحقيقي بيلاقيهم جاهزين. ===== */
const queryLog = new AsyncLocalStorage<{ sql: string; params: any[] }[]>();

export function prefetchPage<T>(fn: () => T): T {
  if (!REMOTE) return fn();
  const log: { sql: string; params: any[] }[] = [];
  queryLog.run(log, () => { try { fn(); } catch { /* مرحلة التسجيل مش لازم تنجح */ } });
  if (log.length) {
    try {
      ready();
      const res = pipeline(log.map((q) => ({ sql: q.sql, params: q.params })));
      log.forEach((q, i) => cacheSet(cacheKey(q.sql, q.params), toObjects(res[i])));
    } catch { /* لو الدفعة فشلت، الاستعلامات هتتنفّذ عادي واحد واحد */ }
  }
  return fn();
}

export function all<T = any>(sql: string, ...params: any[]): T[] {
  const log = queryLog.getStore();
  if (log) { log.push({ sql, params }); return []; }
  if (!REMOTE) return localDb().prepare(sql).all(...params) as T[];
  ready();
  const k = cacheKey(sql, params);
  const hit = cacheGet<T[] | T>(k);
  if (Array.isArray(hit)) return hit;
  if (hit) return [hit];
  const rows = toObjects(pipeline([{ sql, params }])[0]) as T[];
  cacheSet(k, rows);
  return rows;
}

export function get<T = any>(sql: string, ...params: any[]): T | undefined {
  const log = queryLog.getStore();
  if (log) { log.push({ sql, params }); return {} as T; }
  if (!REMOTE) return localDb().prepare(sql).get(...params) as T | undefined;
  ready();
  const k = cacheKey(sql, params);
  const hit = cacheGet<T | T[] | undefined>(k);
  if (hit !== undefined) return Array.isArray(hit) ? (hit[0] as T | undefined) : hit;
  const row = (toObjects(pipeline([{ sql, params }])[0])[0] ?? undefined) as T | undefined;
  cacheSet(k, row);
  return row;
}

/**
 * دفعة قراءة: كل الاستعلامات بتروح لـTurso في طلب واحد بدل رحلة لكل واحد.
 * بترجع مصفوفة نتائج بنفس ترتيب الاستعلامات، وكل نتيجة بنفس شكل all().
 * للقراءة بس — أي كتابة تفضل من run() عشان تصفير الكاش.
 */
export function batch<T = any>(queries: { sql: string; params?: any[] }[]): T[][] {
  if (!queries.length) return [];
  if (!REMOTE) return queries.map((q) => localDb().prepare(q.sql).all(...(q.params ?? [])) as T[]);
  ready();
  const res = pipeline(queries.map((q) => ({ sql: q.sql, params: q.params ?? [] })));
  return queries.map((_, i) => toObjects(res[i]) as T[]);
}

export function run(sql: string, ...params: any[]) {
  if (!REMOTE) return localDb().prepare(sql).run(...params);
  ready();
  readCache.clear();
  const res = pipeline([{ sql, params }])[0];
  return {
    changes: res?.affected_row_count ?? 0,
    lastInsertRowid: res?.last_insert_rowid ? Number(res.last_insert_rowid) : undefined,
  };
}

export function tx<T>(fn: () => T): T {
  return fn();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function id(prefix = ""): string {
  const raw = crypto.randomUUID().replace(/-/g, "");
  return prefix ? `${prefix}_${raw.slice(0, 22)}` : raw;
}
