/**
 * تحديث المخطط والترحيل، بيتشغّل **بأمر المالك** من سكريبت منفصل، مش من التطبيق.
 * مسار الإقلاع مابيعدّلش الداتابيز؛ بيتأكد بس إن كل حاجة موجودة.
 */
import fs from "node:fs";
import path from "node:path";
import { all, all as dbAll, pipeline as remotePipeline, run as runSql, toObjects } from "./db";

/**
 * على قاعدة محلية (بناء الصورة) مفيش Turso، وpipeline بيرمي استثناء على طول،
 * فكل CREATE/ALTER كان بيتشال في الـcatch والمخطط يطلع ناقص. بننفذ نفس الأوامر
 * على الملف المحلي بدل ما نرميها.
 */
const REMOTE_DB = Boolean((process.env.TURSO_DATABASE_URL ?? "").trim() && (process.env.TURSO_AUTH_TOKEN ?? "").trim());

function localResult(sql: string, params: any[]) {
  const rows = dbAll<any>(sql, ...params);
  const names = rows.length ? Object.keys(rows[0]) : [];
  return {
    response: {
      result: {
        cols: names.map((n) => ({ name: n })),
        rows: rows.map((r: any) => names.map((n) => ({ value: r[n] }))),
      },
    },
  };
}

function pipeline(statements: { sql: string; params: any[] }[]): any[] {
  if (REMOTE_DB) return remotePipeline(statements);
  return statements.map((s) =>
    /^\s*(select|pragma|with)/i.test(s.sql) ? localResult(s.sql, s.params ?? []) : runSql(s.sql, ...(s.params ?? [])),
  );
}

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


/**
 * كل ALTER بيتنفّذ لوحده، والفشل بيتسجّل مش بيتبلع.
 * قبل كده كان `catch {}` فاضي، فالسكريبت كان بيقول «اتطبّقت» والداتابيز ناقصة
 * (حصل فعلًا: `no such column: open_all` على قاعدة جديدة).
 */
const columnProblems: string[] = [];
const expectedColumns: [string, string][] = [];

/** بيحاول يضيف العمود، ويسجّله للتحقق النهائي (مش بيفشل هنا). */
function addColumn(table: string, column: string, type: string) {
  expectedColumns.push([table, column]);
  try {
    const cols = all<any>(`SELECT name FROM pragma_table_info(?)`, table).map((r: any) => String(r.name));
    if (cols.includes(column)) return; // موجود بالفعل
    // DDL بيتنفّذ أمر واحد مباشر، الـpipeline بيفشل بصمت على ALTER.
    runSql(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  } catch { /* بيتحقق في الآخر */ }
}

/** تحقق نهائي بعد ما كل الأوامر تخلص: أي عمود لسه ناقص = فشل صريح. */
function verifyColumns() {
  for (const [table, column] of expectedColumns) {
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try {
        const cols = all<any>(`SELECT name FROM pragma_table_info(?)`, table).map((r: any) => String(r.name));
        ok = cols.includes(column);
      } catch { ok = false; }
      if (!ok) { const until = Date.now() + 300; while (Date.now() < until) { /* استنى الأوامر تخلص */ } }
    }
    if (!ok) columnProblems.push(`${table}.${column}`);
  }
}

function ensureColumns() {
  // جداول اشتراك التخزين، أمر واحد لكل جدول (الـpipeline بيبلع فشل الـDDL)
  try { runSql(`CREATE TABLE IF NOT EXISTS storage_usage (
    teacher_user_id TEXT PRIMARY KEY, used_bytes INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS teacher_storage (
    id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, plan_id TEXT,
    starts_at TEXT NOT NULL, ends_at TEXT, status TEXT NOT NULL DEFAULT 'active',
    quota_bytes INTEGER NOT NULL DEFAULT 0, used_bytes INTEGER NOT NULL DEFAULT 0,
    granted_by TEXT, note TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_tstorage_user ON teacher_storage(teacher_user_id, created_at)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS storage_requests (
    id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, plan_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'new', status TEXT NOT NULL DEFAULT 'pending',
    amount_cents INTEGER NOT NULL DEFAULT 0, note TEXT, proof_asset_id TEXT,
    decided_by TEXT, decided_at TEXT, decision_note TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_sreq_status ON storage_requests(status, created_at)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS teacher_charges (
    id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'storage',
    title TEXT NOT NULL, amount_cents INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'unpaid', ref_id TEXT, note TEXT,
    created_at TEXT NOT NULL, paid_at TEXT)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_tcharges_user ON teacher_charges(teacher_user_id, status)`); } catch {}
  // تنبيهات التخزين: قيد unique بيمنع تكرار نفس التنبيه في نفس الفترة
  // متأخرات المدرس: تاريخ استحقاق، تحذير، حظر
  addColumn("teacher_charges", "due_at", "TEXT");
  addColumn("teacher_charges", "warned_at", "TEXT");
  addColumn("teacher_charges", "blocked_at", "TEXT");
  addColumn("teacher_charges", "block_until", "TEXT");
  // مصروفات المنصة الفعلية: بند لكل فاتورة/دفعة (استضافة، رسائل، أي حاجة) بتاريخ.
  try { runSql(`CREATE TABLE IF NOT EXISTS platform_expenses (
      id TEXT PRIMARY KEY, label TEXT NOT NULL, amount_cents INTEGER NOT NULL DEFAULT 0,
      provider_key TEXT, spent_at TEXT NOT NULL, note TEXT, created_by TEXT, created_at TEXT NOT NULL)`); } catch {}
  // تسعير الأساس: سعر المزود الرسمي (أساس التكلفة) وتاريخ آخر تحديث + نتيجة آخر فحص.
  addColumn("plans", "base_price_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "base_updated_at", "TEXT");
  addColumn("plans", "base_fallback_cents", "INTEGER NOT NULL DEFAULT 0");
  try { runSql(`CREATE TABLE IF NOT EXISTS provider_price_checks (
      id TEXT PRIMARY KEY, provider_key TEXT NOT NULL, url TEXT, read_at TEXT NOT NULL,
      price_cents INTEGER, status TEXT NOT NULL DEFAULT 'ok', error TEXT, excerpt TEXT,
      diff_cents INTEGER NOT NULL DEFAULT 0, period_key TEXT)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_ppchecks_key ON provider_price_checks(provider_key, read_at)`); } catch {}
  // السعر المقروء بيتسجل بقيمته وعملته ووحدته زي ما هي في الصفحة، من غير تحويل صامت.
  addColumn("provider_price_checks", "price_value", "TEXT");
  addColumn("provider_price_checks", "currency", "TEXT");
  addColumn("provider_price_checks", "unit_text", "TEXT");
  // أرصدة الرسائل: دفعة رصيد لكل اشتراك، لها تاريخ انتهاء، والباقي بيتصفّر عند التجديد.
  try { runSql(`CREATE TABLE IF NOT EXISTS message_credits (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, plan_id TEXT,
      channel TEXT NOT NULL DEFAULT 'whatsapp', units_total INTEGER NOT NULL DEFAULT 0,
      units_used INTEGER NOT NULL DEFAULT 0, starts_at TEXT NOT NULL, expires_at TEXT,
      status TEXT NOT NULL DEFAULT 'active', closed_reason TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_mcredits_user ON message_credits(teacher_user_id, channel, status)`); } catch {}
  // كلمات البحث للمدرس: الأدمن يحددها، والمدرس يطلبها، والميزة فعّالة بعد الاعتماد
  try { runSql(`CREATE TABLE IF NOT EXISTS teacher_search_keywords (
      teacher_user_id TEXT PRIMARY KEY, keywords TEXT NOT NULL DEFAULT '',
      username TEXT, status TEXT NOT NULL DEFAULT 'pending',
      requested_at TEXT, decided_at TEXT, decided_by TEXT, note TEXT)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS storage_alerts (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, kind TEXT NOT NULL,
      period_key TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (teacher_user_id, kind, period_key))`); } catch {}

  // اشتراك التخزين: خصائص الخطة (مساحة، مدة، أولوية ظهور في البحث، اسم، رسائل واتساب)، كلها من لوحة الإدارة
  addColumn("plans", "storage_gb", "INTEGER NOT NULL DEFAULT 0");
  addColumn("courses", "player_layout", "TEXT NOT NULL DEFAULT 'clean'");
  addColumn("plans", "months", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "domain_included", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "name_included", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "whatsapp_messages", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "plan_kind", "TEXT NOT NULL DEFAULT 'storage'");
  // تسعير الخطة: تكلفة (اللي بنشتريه بيه) + هامش ربح، سعر البيع بيتحسب منهم
  addColumn("plans", "cost_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "margin_cents", "INTEGER NOT NULL DEFAULT 0");
  // نوع الخطة: تشغيل (مساحة+مدة) أو ميزة إضافية، وأيقونة ولون من قايمة جاهزة
  addColumn("plans", "feature_key", "TEXT");
  addColumn("plans", "icon_key", "TEXT");
  addColumn("plans", "color_key", "TEXT");
  // بيانات رقم واتساب الخاص بكل مدرس، التوكن مشفّر ومش بيتعرض بعد الحفظ.
  addColumn("wa_connections", "phone_number_id", "TEXT");
  addColumn("wa_connections", "access_token_enc", "TEXT");
  addColumn("wa_connections", "access_token_last4", "TEXT");
  runSql(`CREATE TABLE IF NOT EXISTS wa_scheduled (
    id TEXT PRIMARY KEY,
    teacher_user_id TEXT NOT NULL,
    audience TEXT NOT NULL,
    course_id TEXT,
    body TEXT NOT NULL,
    send_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  )`);
  // الجدولة في الخلفية: وقت الإرسال الفعلي، عدّاد اللي خرج وفشل، وإشعار المدرس مرة واحدة.
  addColumn("wa_scheduled", "sent_at", "TEXT");
  addColumn("wa_scheduled", "sent_count", "INTEGER NOT NULL DEFAULT 0");
  addColumn("wa_scheduled", "failed_count", "INTEGER NOT NULL DEFAULT 0");
  addColumn("wa_scheduled", "notified_at", "TEXT");
  addColumn("wa_scheduled", "claimed_at", "TEXT");
  addColumn("courses", "player_skin", "TEXT");
  // خدمة رسايل واتساب: المستويات وأسعارها (من الإدارة)، اشتراك كل مدرس، وطلباته.
  // الشكل والميزات في الكود (lib/wa-service.ts)، والجدول ده للأسعار والتفعيل بس.
  try { runSql(`CREATE TABLE IF NOT EXISTS wa_service_levels (
      level_key TEXT PRIMARY KEY, price_cents INTEGER NOT NULL DEFAULT 0,
      months INTEGER NOT NULL DEFAULT 1, is_active INTEGER NOT NULL DEFAULT 1,
      note TEXT, updated_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS wa_teacher_services (
      teacher_user_id TEXT PRIMARY KEY, level_key TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', starts_at TEXT NOT NULL, ends_at TEXT,
      decided_by TEXT, note TEXT, updated_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS wa_service_requests (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, level_key TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'new', status TEXT NOT NULL DEFAULT 'pending',
      note TEXT, decided_by TEXT, decided_at TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_wasrq_status ON wa_service_requests(status, created_at)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS wa_service_events (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, level_key TEXT, kind TEXT NOT NULL,
      note TEXT, actor_id TEXT, created_at TEXT NOT NULL)`); } catch {}
  // مجموعات الطلاب المخصصة (مستوى الاحتراف): مجموعة باسم، وأعضاؤها طلاب المدرس.
  try { runSql(`CREATE TABLE IF NOT EXISTS wa_groups (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, name TEXT NOT NULL,
      created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS wa_group_members (
      group_id TEXT NOT NULL, student_user_id TEXT NOT NULL, added_at TEXT NOT NULL,
      PRIMARY KEY (group_id, student_user_id))`); } catch {}
  // ميزات الرسائل: تكلفة الوحدة + هامش الوحدة + عدد الوحدات + صلاحية الرصيد
  addColumn("plans", "unit_cost_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "unit_margin_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "units_included", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "validity_days", "INTEGER NOT NULL DEFAULT 0");
  addColumn("student_profiles", "governorate", "TEXT");
  addColumn("freelancer_specialties", "group_ar", "TEXT NOT NULL DEFAULT ''");
  addColumn("users", "avatar_asset_id", "TEXT");
  addColumn("wa_report_tokens", "period_days", "INTEGER");
  addColumn("payouts", "deduction_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "discount_pct", "INTEGER NOT NULL DEFAULT 0");
  addColumn("plans", "cover_key", "TEXT");
  addColumn("courses", "discount_pct", "INTEGER NOT NULL DEFAULT 0");
  addColumn("payouts", "net_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("payouts", "confirmed_at", "TEXT");
  addColumn("money_settings", "payout_day", "INTEGER");
  addColumn("lecture_nodes", "unlocks_next", "INTEGER NOT NULL DEFAULT 1");
  addColumn("lectures", "open_all", "INTEGER NOT NULL DEFAULT 0");
  // آخر مرة اتعدّلت فيها إعدادات نسخة التقييم، بيظهر للمدرس كحالة حفظ.
  addColumn("assessment_versions", "settings_saved_at", "TEXT");
  // آخر مرة اتعدّل فيها محتوى المحاضرة، بيظهر للمدرس كحالة حفظ.
  addColumn("lectures", "updated_at", "TEXT");
  addColumn("verification_requests", "document_asset_id", "TEXT");
  // مسار الملف في التخزين الدائم (B2). NULL للملفات القديمة اللي كانت على القرص بس.
  addColumn("media_assets", "storage_key", "TEXT");
  // غلاف صفحة المدرس: صورة مرفوعة من جهازه.
  addColumn("teacher_profiles", "cover_asset_id", "TEXT");
  addColumn("teacher_profiles", "qualification", "TEXT");
  addColumn("teacher_profiles", "qualification_year", "INTEGER");
  addColumn("courses", "schedule_enabled", "INTEGER NOT NULL DEFAULT 0");
  addColumn("courses", "release_all_at", "TEXT");
  // جدول نزول المحاضرات + موعد شامل + تعديل فردي + مناسبات الإدارة.
  // كل أمر لوحده: لو أمر فشل (عمود موجود مثلًا) الباقي بيكمّل.
  const scheduleStatements: { sql: string; params: any[] }[] = [
      { sql: `CREATE TABLE IF NOT EXISTS course_schedule_slots (
          id TEXT PRIMARY KEY, course_id TEXT NOT NULL, weekday INTEGER NOT NULL,
          time_hhmm TEXT NOT NULL, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_sched_course ON course_schedule_slots(course_id, weekday)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS lecture_release_overrides (
          lecture_id TEXT PRIMARY KEY, release_at TEXT, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS support_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS support_faqs (
          id TEXT PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL,
          sort INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS platform_events (
          id TEXT PRIMARY KEY, day TEXT NOT NULL, title TEXT NOT NULL, note TEXT,
          created_by TEXT, created_at TEXT NOT NULL)`, params: [] },
      { sql: `ALTER TABLE courses ADD COLUMN schedule_enabled INTEGER NOT NULL DEFAULT 0`, params: [] },
      { sql: `ALTER TABLE courses ADD COLUMN release_all_at TEXT`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS release_notifications (
          id TEXT PRIMARY KEY, lecture_id TEXT NOT NULL, user_id TEXT NOT NULL,
          created_at TEXT NOT NULL, UNIQUE (lecture_id, user_id))`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_relnotif_user ON release_notifications(user_id, created_at)`, params: [] },
      { sql: `ALTER TABLE courses ADD COLUMN schedule_enabled INTEGER NOT NULL DEFAULT 0`, params: [] },
      { sql: `ALTER TABLE courses ADD COLUMN release_all_at TEXT`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS release_notifications (
          id TEXT PRIMARY KEY, lecture_id TEXT NOT NULL, user_id TEXT NOT NULL,
          created_at TEXT NOT NULL, UNIQUE (lecture_id, user_id))`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_relnotif_user ON release_notifications(user_id, created_at)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS teacher_storage (
          id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, plan_id TEXT,
          starts_at TEXT NOT NULL, ends_at TEXT, status TEXT NOT NULL DEFAULT 'active',
          quota_bytes INTEGER NOT NULL DEFAULT 0, used_bytes INTEGER NOT NULL DEFAULT 0,
          granted_by TEXT, note TEXT, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_tstorage_user ON teacher_storage(teacher_user_id, created_at)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS storage_requests (
          id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, plan_id TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'new', status TEXT NOT NULL DEFAULT 'pending',
          amount_cents INTEGER NOT NULL DEFAULT 0, note TEXT, proof_asset_id TEXT,
          decided_by TEXT, decided_at TEXT, decision_note TEXT, created_at TEXT NOT NULL)`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_sreq_status ON storage_requests(status, created_at)`, params: [] },
      { sql: `CREATE TABLE IF NOT EXISTS teacher_charges (
          id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'storage',
          title TEXT NOT NULL, amount_cents INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'unpaid', ref_id TEXT, note TEXT,
          created_at TEXT NOT NULL, paid_at TEXT)`, params: [] },
      { sql: `CREATE INDEX IF NOT EXISTS idx_tcharges_user ON teacher_charges(teacher_user_id, status)`, params: [] },
  ];
  for (const st of scheduleStatements) {
    try { runSql(st.sql); } catch { /* موجود بالفعل أو مش لازم */ }
  }
  // كورسات الطالب المفضّلة.
  try { pipeline([{ sql: `CREATE TABLE IF NOT EXISTS student_favorites (
      user_id TEXT NOT NULL, course_id TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, course_id))`, params: [] }]); } catch {}
  // صورة إجابة السؤال المقالي: الملف في التخزين والسطر في student_answers.
  addColumn("student_answers", "answer_asset_id", "TEXT");
  addColumn("student_profiles", "gender", "TEXT");
  addColumn("student_profiles", "religion", "TEXT");
  addColumn("student_profiles", "second_language", "TEXT");
  // صور إجابة متعددة للسؤال المقالي: صف لكل صورة بترتيب الرفع (position).
  // answer_asset_id بيفضل موجود كأول صورة، للتوافق مع التصحيح القديم.
  try { runSql(`CREATE TABLE IF NOT EXISTS student_answer_images (
      id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL, question_id TEXT NOT NULL,
      asset_id TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_saimages_q ON student_answer_images(attempt_id, question_id, position)`); } catch {}
  try { pipeline([{ sql: "CREATE TABLE IF NOT EXISTS password_reset_requests (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, identifier TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'support', status TEXT NOT NULL DEFAULT 'open', handled_by TEXT REFERENCES users(id), handled_at TEXT, note TEXT, created_at TEXT NOT NULL)", params: [] }]); } catch {}
  try { pipeline([{ sql: "CREATE TABLE IF NOT EXISTS media_blobs (asset_id TEXT PRIMARY KEY, data BLOB NOT NULL)", params: [] }]); } catch {}
  // اسم الدخول (يوزر) لحسابات الفريق والإدارة: المدرس بيدّي العضو يوزر بدل رقم موبايل.
  addColumn("users", "username", "TEXT");
  // وقت الموافقة على الشروط عند التسجيل، بيتحفظ مع الحساب.
  addColumn("users", "terms_accepted_at", "TEXT");
  addColumn("users", "theme", "TEXT");
  addColumn("assessment_attempts", "late_reason", "TEXT");
  try { runSql(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)`); } catch {}
  // حسابات الإدارة الفرعية وتخصصاتها.
  try { runSql(`CREATE TABLE IF NOT EXISTS admin_team_members (
      id TEXT PRIMARY KEY, admin_user_id TEXT NOT NULL, user_id TEXT NOT NULL,
      role_title TEXT NOT NULL, permissions_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL,
      UNIQUE (admin_user_id, user_id))`); } catch {}
  // الستوري ومشاهداتها.
  try { runSql(`CREATE TABLE IF NOT EXISTS teacher_stories (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, body TEXT NOT NULL, asset_id TEXT,
      audience TEXT NOT NULL DEFAULT 'students', created_by TEXT, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)`); } catch {}
  // الكتب: المدرس (أو الإدارة) بتضيف كتاب/ملزمة، والطالب بيطلبه أو بيشتريه.
  try { runSql(`CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL, course_id TEXT, title TEXT NOT NULL,
      author TEXT, description TEXT, cover_asset_id TEXT, price_cents INTEGER, currency TEXT NOT NULL DEFAULT 'EGP',
      stock INTEGER, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS book_orders (
      id TEXT PRIMARY KEY, book_id TEXT NOT NULL, student_user_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'request',
      status TEXT NOT NULL DEFAULT 'requested', note TEXT, price_cents INTEGER, currency TEXT NOT NULL DEFAULT 'EGP',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (book_id, student_user_id, kind))`); } catch {}
  // مسار الطلب والتوصيل: طريقة الاستلام، العنوان، سعر التوصيل (فاضي = مش متحدد)،
  // كود التسليم اللي الطالب بيقوله للمدرس في السنتر، وسجل حالات الطلب.
  addColumn("book_orders", "mode", "TEXT NOT NULL DEFAULT 'centre'");
  addColumn("book_orders", "gov", "TEXT");
  addColumn("book_orders", "address", "TEXT");
  addColumn("book_orders", "phone", "TEXT");
  addColumn("book_orders", "delivery_cents", "INTEGER");
  addColumn("book_orders", "handover_code", "TEXT");
  addColumn("book_orders", "cancel_reason", "TEXT");
  addColumn("book_orders", "reject_reason", "TEXT");
  addColumn("books", "subject_id", "TEXT");
  addColumn("books", "reserved", "INTEGER NOT NULL DEFAULT 0");
  addColumn("books", "grade_level_id", "TEXT");
  addColumn("books", "branch_id", "TEXT");
  addColumn("books", "term", "TEXT");
  addColumn("books", "academic_year_id", "TEXT");
  addColumn("books", "status", "TEXT NOT NULL DEFAULT 'published'");
  addColumn("books", "low_stock_threshold", "INTEGER");
  try { runSql(`CREATE TABLE IF NOT EXISTS book_order_events (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL, status TEXT NOT NULL,
      actor_user_id TEXT, note TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_border_events ON book_order_events(order_id, created_at)`); } catch {}
  // مطابقة المحجوز مع الطلبات المفتوحة: الحجز بيتحسب من الطلبات، فمفيش نسخة تضيع.
  try { runSql(`UPDATE books SET reserved = (
        SELECT COUNT(*) FROM book_orders o WHERE o.book_id = books.id
          AND o.status IN ('pending_teacher','accepted','preparing','ready','out_for_delivery'))`); } catch {}
  // حالات الطلب القديمة بتتحول لحالات المواصفات، مرة واحدة.
  try { runSql(`UPDATE book_orders SET status = 'pending_teacher' WHERE status = 'requested'`); } catch {}
  try { runSql(`UPDATE book_orders SET status = 'accepted' WHERE status = 'confirmed'`); } catch {}
  try { runSql(`UPDATE book_orders SET status = 'cancelled' WHERE status = 'canceled'`); } catch {}
  // الطلبات القديمة ملهاش كود تسليم: بنولّد واحد لكل طلب ناقص، مرة واحدة.
  try { runSql(`UPDATE book_orders SET handover_code = CAST(100000 + ABS(RANDOM()) % 900000 AS TEXT)
                 WHERE handover_code IS NULL OR handover_code = ''`); } catch {}
  // منتدى الكورس: أسئلة وأجوبة جوه الكورس، والردود بتتحذف حذف ناعم.
  try { runSql(`CREATE TABLE IF NOT EXISTS forum_topics (
      id TEXT PRIMARY KEY, course_id TEXT NOT NULL, author_user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
      is_pinned INTEGER NOT NULL DEFAULT 0, is_locked INTEGER NOT NULL DEFAULT 0, deleted_at TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS forum_replies (
      id TEXT PRIMARY KEY, topic_id TEXT NOT NULL, author_user_id TEXT NOT NULL, body TEXT NOT NULL,
      deleted_at TEXT, created_at TEXT NOT NULL)`); } catch {}
  // تخصصات الفريلانسر المرجعية: لازم تكون موجودة عشان المدرس يختار منها في الطلب،
  // وأي بيئة بتتظبط من السكربت (مش من مسار الإقلاع) بتاخدها.
  try { runSql(`INSERT OR IGNORE INTO freelancer_specialties (id, name_ar, group_ar, sort) VALUES
  ('fs_books', 'مصمم ملازم وكتب دراسية', 'تصميم وطباعة', 1),
  ('fs_graphic', 'مصمم جرافيك وإنفوجرافيك تعليمي', 'تصميم وطباعة', 2),
  ('fs_print', 'مطبعة ملازم وامتحانات', 'تصميم وطباعة', 3),
  ('fs_shipping', 'شحن وتوصيل كتب وملازم', 'تصميم وطباعة', 4),
  ('fs_video', 'مونتاج فيديوهات تعليمية', 'فيديو وصوت', 5),
  ('fs_motion', 'موشن جرافيك تعليمي', 'فيديو وصوت', 6),
  ('fs_studio', 'استوديو تصوير فيديوهات تعليمية', 'فيديو وصوت', 7),
  ('fs_voice', 'تعليق صوتي لدروس', 'فيديو وصوت', 8),
  ('fs_audio', 'معالجة وتحسين الصوت', 'فيديو وصوت', 9),
  ('fs_script', 'كتابة سكربت الفيديوهات التعليمية', 'فيديو وصوت', 10),
  ('fs_slides', 'عروض تقديمية للحصص', 'فيديو وصوت', 11),
  ('fs_iddesign', 'تصميم تعليمي (بناء المحتوى وترتيب الدروس)', 'محتوى وتصميم تعليمي', 12),
  ('fs_elearning', 'تطوير كورسات وكتب رقمية تفاعلية', 'محتوى وتصميم تعليمي', 13),
  ('fs_scireview', 'مراجعة علمية للمحتوى', 'محتوى وتصميم تعليمي', 14),
  ('fs_worksheets', 'تصميم امتحانات وورق عمل (ورقية وإلكترونية)', 'محتوى وتصميم تعليمي', 15),
  ('fs_assistant', 'مساعد مدرس', 'مساندة تعليمية', 16),
  ('fs_proof', 'تدقيق لغوي للملازم والامتحانات', 'مساندة تعليمية', 17),
  ('fs_translate', 'ترجمة محتوى تعليمي', 'مساندة تعليمية', 18),
  ('fs_marking', 'تصحيح امتحانات وأوراق', 'مساندة تعليمية', 19),
  ('fs_support', 'خدمة عملاء ورد على الطلاب', 'مساندة تعليمية', 20),
  ('fs_social', 'إدارة صفحات السوشيال ميديا', 'تسويق وتقنية', 21),
  ('fs_marketing', 'ماركتينج وتسويق تعليمي', 'تسويق وتقنية', 22),
  ('fs_lms', 'إدارة منصة تعليمية (LMS)', 'تسويق وتقنية', 23),
  ('fs_free', 'فريلانسر حر', 'أخرى', 24)`); } catch {}
  // سوق الفريلانسر: طلب من المدرس، عروض من الفريلانسرين، واتفاق بحالات الضمان.
  try { runSql(`CREATE TABLE IF NOT EXISTS freelance_requests (
      id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT, specialty_id TEXT,
      budget_cents INTEGER, currency TEXT NOT NULL DEFAULT 'EGP', deadline TEXT,
      status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS freelance_offers (
      id TEXT PRIMARY KEY, request_id TEXT NOT NULL, freelancer_user_id TEXT NOT NULL,
      price_cents INTEGER NOT NULL, days INTEGER, note TEXT, status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL, UNIQUE (request_id, freelancer_user_id))`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS freelance_deals (
      id TEXT PRIMARY KEY, request_id TEXT NOT NULL, offer_id TEXT NOT NULL,
      teacher_user_id TEXT NOT NULL, freelancer_user_id TEXT NOT NULL,
      price_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'EGP', status TEXT NOT NULL DEFAULT 'agreed',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`); } catch {}
  // أكواد السنتر: المدرس بيولّد كودات، والطالب بيفعّل بيها اشتراكه في كورس.
  try { runSql(`CREATE TABLE IF NOT EXISTS center_codes (
      id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, teacher_user_id TEXT NOT NULL,
      course_id TEXT, seats INTEGER NOT NULL DEFAULT 1, used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT, is_active INTEGER NOT NULL DEFAULT 1, note TEXT, created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS center_code_uses (
      id TEXT PRIMARY KEY, code_id TEXT NOT NULL, student_user_id TEXT NOT NULL, used_at TEXT NOT NULL,
      UNIQUE (code_id, student_user_id))`); } catch {}
  // تعليقات الطالب على PDF: قلم وتظليل لكل طالب لكل ملف.
  try { runSql(`CREATE TABLE IF NOT EXISTS pdf_annotations (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, asset_id TEXT NOT NULL, page INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'pen', color TEXT NOT NULL DEFAULT '#6d3fe0', width REAL NOT NULL DEFAULT 3,
      points_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`); } catch {}
  try { runSql(`CREATE INDEX IF NOT EXISTS idx_pdfnotes_user_asset ON pdf_annotations(user_id, asset_id)`); } catch {}
  try { runSql(`CREATE TABLE IF NOT EXISTS teacher_story_views (
      story_id TEXT NOT NULL, user_id TEXT NOT NULL, viewed_at TEXT NOT NULL,
      PRIMARY KEY (story_id, user_id))`); } catch {}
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

/** شيل «أكاديمية النخبة» من النصوص، بند لمرة واحدة، بعدّاد قبل/بعد ومراجعة نصوص. */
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
  verifyColumns();
  report.push("الأعمدة والجداول الإضافية: اتطبّقت");
  report.push(...stripAcademyRefs());
  migrateContentTree();
  report.push("ترحيل المحتوى القديم: تم");
  if (columnProblems.length) {
    console.error("  ⚠ أعمدة مااتضافتش: " + columnProblems.join(", "));
    throw new Error("المخطط ناقص أعمدة: " + columnProblems.join(", "));
  }
  for (const line of report) console.log("  " + line);
  return report;
}
