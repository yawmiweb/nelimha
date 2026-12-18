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

export function pipeline(statements: { sql: string; params: any[] }[]): RemoteResult[] {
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

export function toObjects(res: RemoteResult | undefined): any[] {
  if (!res) return [];
  const cols = (res.cols ?? []).map((c) => c.name);
  return (res.rows ?? []).map((row) => {
    const obj: any = {};
    cols.forEach((c, i) => {
      // اسم العمود ممكن يرجع بحروف كبيرة من قاعدة الإنتاج (ACTION)، والكود كله
      // بيقرا بحروف صغيرة — فبنوحّد المفتاح، ونسيب الاسم الأصلي كمان للاحتياط.
      const v = valueOf(row[i]);
      obj[String(c).toLowerCase()] = v;
      if (c !== String(c).toLowerCase()) obj[c] = v;
    });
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

/* ===== فحص المخطط: قراءة بس ===== */
/**
 * مسار الإقلاع مابيعدّلش الداتابيز ولا بيكتب صف. بيتأكد بس إن كل جدول وعمود
 * التطبيق محتاجه موجود، ولو ناقص حاجة بيرمي خطأ بالاسم عشان يبان بصوت عالي.
 * التحديث نفسه بيتم بسكريبت منفصل: `npm run db:schema` (وبعده `npm run db:seed-demo`).
 */
const REQUIRED_TABLES = [
  "users", "courses", "content_nodes", "content_node_completions", "content_node_positions",
  "media_blobs", "password_reset_requests", "verification_requests", "assessments",
  "assessment_questions", "assessment_versions", "enrollments", "user_roles",
];

const REQUIRED_COLUMNS: [string, string][] = [
  ["student_profiles", "governorate"], ["freelancer_specialties", "group_ar"],
  ["users", "avatar_asset_id"], ["users", "is_demo"], ["wa_report_tokens", "period_days"],
  ["payouts", "deduction_cents"], ["payouts", "net_cents"], ["payouts", "confirmed_at"],
  ["plans", "discount_pct"], ["plans", "cover_key"], ["courses", "discount_pct"],
  ["money_settings", "payout_day"], ["lecture_nodes", "unlocks_next"], ["lectures", "open_all"],
  ["lectures", "updated_at"], ["assessment_versions", "settings_saved_at"],
  ["verification_requests", "document_asset_id"], ["media_assets", "storage_key"],
  ["content_nodes", "description"], ["content_nodes", "gate_after"],
  ["content_nodes", "lock_on"], ["content_nodes", "lock_ref"],
];

export class SchemaOutOfSyncError extends Error {
  missing: string[];
  constructor(missing: string[]) {
    super(`قاعدة البيانات محتاجة تحديث — ناقص: ${missing.join(", ")}`);
    this.name = "SchemaOutOfSyncError";
    this.missing = missing;
  }
}

/** فرق المخطط: نقي وبلا قاعدة — بيتختبر لوحده. */
export function diffSchema(
  tables: string[],
  cols: { t: string; c: string }[],
  requiredTables: string[] = REQUIRED_TABLES,
  requiredColumns: [string, string][] = REQUIRED_COLUMNS,
): string[] {
  const tableSet = new Set(tables.map((t) => String(t).toLowerCase()));
  const colSet = new Set(cols.map((r) => `${String(r.t).toLowerCase()}.${String(r.c).toLowerCase()}`));
  const missingTables = requiredTables.filter((t) => !tableSet.has(t));
  const missingCols = requiredColumns.filter(([t, c]) => !colSet.has(`${t}.${c}`));
  return [
    ...missingTables.map((t) => `جدول ${t}`),
    ...missingCols.map(([t, c]) => `${t}.${c}`),
  ];
}

export function verifySchema() {
  let tables: string[] = [];
  let cols: any[] = [];
  try {
    tables = toObjects(pipeline([{ sql: "SELECT name FROM sqlite_master WHERE type = 'table'", params: [] }])[0])
      .map((r: any) => String(r.name).toLowerCase());
  } catch (e) {
    console.error("[schema] تعذّر قراءة قائمة الجداول:", (e as Error).message);
    throw e;
  }
  try {
    cols = toObjects(pipeline([{ sql: "SELECT m.name AS t, p.name AS c FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type = 'table'", params: [] }])[0]);
  } catch { cols = []; }
  const missing = diffSchema(tables, cols);
  if (missing.length) {
    console.error("[schema] قاعدة البيانات ناقصة — شغّل npm run db:schema:", missing.join(", "));
    throw new SchemaOutOfSyncError(missing);
  }
}

function ready() {
  if (global.__nelimha_ready) return;
  // قراءة بس: مفيش أي كتابة ولا تعديل على الداتابيز من مسار الإقلاع.
  if (REMOTE) verifySchema();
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
  if (!REMOTE) {
    const r = localDb().prepare(sql).run(...params);
    if (/^\s*update/i.test(sql) && (r.changes ?? 0) === 0) {
      console.warn("[db] تحديث مالوش أثر — مفيش صف مطابق:", sql.replace(/\s+/g, " ").slice(0, 120));
    }
    return r;
  }
  ready();
  readCache.clear();
  const res = pipeline([{ sql, params }])[0];
  const changes = res?.affected_row_count ?? 0;
  // تحديث مالوش أثر = غالبًا الصف مش موجود أو الشرط غلط. بنسمعه في اللوج
  // بدل ما الشاشة تقول «اتحفظ» على حاجة ماتحفظتش.
  if (/^\s*update/i.test(sql) && changes === 0) {
    console.warn("[db] تحديث مالوش أثر — مفيش صف مطابق:", sql.replace(/\s+/g, " ").slice(0, 120));
  }
  return {
    changes,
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
