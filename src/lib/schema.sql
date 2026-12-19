-- نِلِمّها — مخطط قاعدة البيانات (SQLite، متوافق مع PostgreSQL بعد تعديل الأنواع)
PRAGMA foreign_keys = ON;

-- ===== المستخدمون والصلاحيات =====
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  username TEXT,
  terms_accepted_at TEXT,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',      -- active | suspended
  phone_verified_at TEXT,
  avatar_asset_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roles (key TEXT PRIMARY KEY, name_ar TEXT NOT NULL, description TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL REFERENCES roles(key),
  scope_type TEXT NOT NULL DEFAULT 'global',  -- global | teacher | academy | course
  scope_id TEXT,
  granted_at TEXT NOT NULL,
  PRIMARY KEY (user_id, role, scope_type, scope_id)
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT
);
CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'verify_phone',
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone, created_at);

-- ===== الكتالوج التعليمي =====
CREATE TABLE IF NOT EXISTS education_systems (id TEXT PRIMARY KEY, key TEXT UNIQUE NOT NULL, name_ar TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS academic_years (id TEXT PRIMARY KEY, system_id TEXT NOT NULL REFERENCES education_systems(id), label TEXT NOT NULL, is_current INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS grade_levels (id TEXT PRIMARY KEY, system_id TEXT NOT NULL REFERENCES education_systems(id), name_ar TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS branches (id TEXT PRIMARY KEY, grade_level_id TEXT NOT NULL REFERENCES grade_levels(id), name_ar TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS subjects (id TEXT PRIMARY KEY, system_id TEXT NOT NULL REFERENCES education_systems(id), name_ar TEXT NOT NULL, code TEXT, sort INTEGER NOT NULL DEFAULT 0);

-- ===== الملفات والوسائط =====
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT REFERENCES users(id),
  kind TEXT NOT NULL,                        -- pdf | image | video | audio | other
  access_policy TEXT NOT NULL DEFAULT 'private', -- private | course | question | public
  course_id TEXT,
  storage_path TEXT NOT NULL,
  mime TEXT NOT NULL,
  byte_size INTEGER NOT NULL DEFAULT 0,
  original_name TEXT,
  page_count INTEGER,
  parent_asset_id TEXT REFERENCES media_assets(id),
  storage_key TEXT,                          -- مسار الملف في التخزين الدائم (B2)؛ NULL للملفات القديمة على القرص
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assets_owner ON media_assets(owner_user_id);

-- ===== الطلاب وأولياء الأمور =====
CREATE TABLE IF NOT EXISTS student_profiles (
  governorate TEXT,
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  education_system_id TEXT REFERENCES education_systems(id),
  academic_year_id TEXT REFERENCES academic_years(id),
  grade_level_id TEXT REFERENCES grade_levels(id),
  branch_id TEXT REFERENCES branches(id),
  guardian_phone TEXT,
  gender TEXT,                               -- male | female
  religion TEXT,
  second_language TEXT,
  status TEXT NOT NULL DEFAULT 'draft',      -- draft | pending | needs_info | approved | rejected | suspended
  submitted_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  decision_note TEXT
);
CREATE TABLE IF NOT EXISTS student_subjects (student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, subject_id TEXT NOT NULL REFERENCES subjects(id), PRIMARY KEY (student_user_id, subject_id));
CREATE TABLE IF NOT EXISTS parent_profiles (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, relation TEXT NOT NULL DEFAULT 'ولي أمر');
CREATE TABLE IF NOT EXISTS parent_student_links (
  id TEXT PRIMARY KEY,
  parent_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',    -- pending | active | rejected
  requested_by TEXT NOT NULL,                -- parent | student
  note TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  UNIQUE (parent_user_id, student_user_id)
);
CREATE TABLE IF NOT EXISTS verification_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,                        -- student | teacher | academy | parent
  payload_json TEXT NOT NULL DEFAULT '{}',
  document_asset_id TEXT REFERENCES media_assets(id),  -- مستند الهوية اللي اترفع في التسجيل
  status TEXT NOT NULL DEFAULT 'pending',    -- pending | approved | rejected | needs_info
  reviewer_id TEXT REFERENCES users(id),
  decision_note TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_vreq_status ON verification_requests(status, created_at);
CREATE TABLE IF NOT EXISTS password_reset_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  identifier TEXT NOT NULL,                  -- اللي المستخدم كتبه، للتوثيق
  channel TEXT NOT NULL DEFAULT 'support',   -- support | email
  status TEXT NOT NULL DEFAULT 'open',       -- open | handled | canceled
  handled_by TEXT REFERENCES users(id),
  handled_at TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pwr_status ON password_reset_requests(status, created_at);

CREATE TABLE IF NOT EXISTS approval_history (
  id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES verification_requests(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES users(id), action TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL
);

-- ===== المدرس والأكاديمية =====
CREATE TABLE IF NOT EXISTS teacher_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  governorate TEXT,
  specialty TEXT,
  years_experience INTEGER NOT NULL DEFAULT 0,
  youtube_channel TEXT,
  sample_video_url TEXT,
  qualification TEXT,
  qualification_year INTEGER,
  status TEXT NOT NULL DEFAULT 'draft',      -- draft | pending | needs_info | approved | rejected | suspended
  is_verified INTEGER NOT NULL DEFAULT 0,
  theme_key TEXT NOT NULL DEFAULT 'clean',   -- clean | dark | fresh
  accent_color TEXT NOT NULL DEFAULT '#8859FF',
  avatar_svg TEXT,
  submitted_at TEXT, reviewed_at TEXT, reviewed_by TEXT REFERENCES users(id), decision_note TEXT
);
CREATE TABLE IF NOT EXISTS academy_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', governorate TEXT, logo_svg TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  theme_key TEXT NOT NULL DEFAULT 'clean', accent_color TEXT NOT NULL DEFAULT '#8859FF',
  submitted_at TEXT, reviewed_at TEXT, reviewed_by TEXT REFERENCES users(id), decision_note TEXT
);
CREATE TABLE IF NOT EXISTS academy_branches (id TEXT PRIMARY KEY, academy_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, address TEXT, phone TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS academy_members (id TEXT PRIMARY KEY, academy_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id), role_title TEXT NOT NULL, permissions_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS teacher_team_members (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL,
  permissions_json TEXT NOT NULL DEFAULT '[]',  -- grading | content | students | payments | support | community | exams
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  UNIQUE (teacher_user_id, user_id)
);
CREATE TABLE IF NOT EXISTS admin_team_members (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL,
  permissions_json TEXT NOT NULL DEFAULT '[]',  -- users | catalog | money | comms | system
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  UNIQUE (admin_user_id, user_id)
);

-- ستوري المدرس: صورة/نص بيظهر للطلاب، وبيتقفل بعد المدة. الحد اليومي من الباقة.
CREATE TABLE IF NOT EXISTS teacher_stories (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  asset_id TEXT,
  audience TEXT NOT NULL DEFAULT 'students',
  created_by TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS teacher_story_views (
  story_id TEXT NOT NULL REFERENCES teacher_stories(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  viewed_at TEXT NOT NULL,
  PRIMARY KEY (story_id, user_id)
);

CREATE TABLE IF NOT EXISTS teacher_support_channels (
  id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,                        -- whatsapp | telegram | hours | rules | forum
  label TEXT NOT NULL, value TEXT NOT NULL, is_public INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
);

-- ===== الكورسات والمحتوى =====
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users(id),
  academy_user_id TEXT REFERENCES users(id),
  title TEXT NOT NULL, slug TEXT UNIQUE, description TEXT NOT NULL DEFAULT '',
  education_system_id TEXT REFERENCES education_systems(id),
  academic_year_id TEXT REFERENCES academic_years(id),
  grade_level_id TEXT REFERENCES grade_levels(id),
  branch_id TEXT REFERENCES branches(id),
  subject_id TEXT REFERENCES subjects(id),
  pricing_type TEXT NOT NULL DEFAULT 'one_time', -- free | one_time | monthly | term | yearly
  price_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',      -- draft | published | archived
  theme_key TEXT NOT NULL DEFAULT 'clean',
  cover_svg TEXT,
  created_at TEXT NOT NULL, published_at TEXT
,
  schedule_enabled INTEGER NOT NULL DEFAULT 0,
  release_all_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_courses_teacher ON courses(teacher_user_id, status);
CREATE TABLE IF NOT EXISTS course_units (id TEXT PRIMARY KEY, course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, title TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS lectures (id TEXT PRIMARY KEY, unit_id TEXT NOT NULL REFERENCES course_units(id) ON DELETE CASCADE, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, is_published INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS content_unlock_rules (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'all',          -- all | any
  conditions_json TEXT NOT NULL DEFAULT '[]' -- [{type:submission|score|date|manual|completion, ...}]
);
CREATE TABLE IF NOT EXISTS lecture_sections (
  id TEXT PRIMARY KEY, lecture_id TEXT NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
  title TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, is_visible INTEGER NOT NULL DEFAULT 1,
  unlock_rule_id TEXT REFERENCES content_unlock_rules(id)
);
CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY, section_id TEXT NOT NULL REFERENCES lecture_sections(id) ON DELETE CASCADE,
  type TEXT NOT NULL,                        -- video_youtube | video_file | pdf | image | link | assessment | analysis_file | announcement
  title TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, is_visible INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL DEFAULT '{}',
  media_asset_id TEXT REFERENCES media_assets(id),
  assessment_id TEXT,
  unlock_rule_id TEXT REFERENCES content_unlock_rules(id),
  duration_sec INTEGER,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS video_chapters (id TEXT PRIMARY KEY, content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE, title TEXT NOT NULL, start_sec INTEGER NOT NULL, end_sec INTEGER, position INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS content_completions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'view', position_sec INTEGER NOT NULL DEFAULT 0, completed_at TEXT NOT NULL,
  UNIQUE (user_id, content_item_id)
);
CREATE TABLE IF NOT EXISTS content_node_completions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES content_nodes(id) ON DELETE CASCADE,
  completed_at TEXT NOT NULL,
  UNIQUE (user_id, node_id)
);
CREATE TABLE IF NOT EXISTS content_node_positions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES content_nodes(id) ON DELETE CASCADE,
  seconds INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
  UNIQUE (user_id, node_id)
);
CREATE TABLE IF NOT EXISTS enrollments (
  id TEXT PRIMARY KEY, course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active',     -- active | expired | revoked
  source TEXT NOT NULL DEFAULT 'subscription',
  starts_at TEXT NOT NULL, expires_at TEXT, created_at TEXT NOT NULL,
  UNIQUE (course_id, student_user_id)
);

-- ===== الواجبات والامتحانات =====
CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  teacher_user_id TEXT NOT NULL REFERENCES users(id),
  lecture_id TEXT REFERENCES lectures(id) ON DELETE SET NULL,
  title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'homework',     -- homework | exam | practice
  template_key TEXT NOT NULL DEFAULT 'classic', -- classic | compact | focus
  status TEXT NOT NULL DEFAULT 'draft',      -- draft | published | archived
  current_version_id TEXT,
  created_at TEXT NOT NULL, published_at TEXT
);
CREATE TABLE IF NOT EXISTS assessment_versions (
  id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL, settings_json TEXT NOT NULL DEFAULT '{}',
  note TEXT, created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS assessment_questions (
  id TEXT PRIMARY KEY, version_id TEXT NOT NULL REFERENCES assessment_versions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'single',       -- single | multi | truefalse | manual
  source_kind TEXT NOT NULL DEFAULT 'pdf_page', -- pdf_page | image | text
  media_asset_id TEXT REFERENCES media_assets(id),
  page_no INTEGER, group_key TEXT, stem_text TEXT,
  points INTEGER NOT NULL DEFAULT 1,
  options_json TEXT NOT NULL DEFAULT '["أ","ب","ج","د"]',
  correct_key TEXT,                          -- "a" | "b" | "a,c" | null
  explanation TEXT, requires_manual INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_questions_version ON assessment_questions(version_id, position);
CREATE TABLE IF NOT EXISTS answer_key_history (id TEXT PRIMARY KEY, question_id TEXT NOT NULL, old_key TEXT, new_key TEXT, actor_id TEXT, reason TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS assessment_attempts (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES assessment_versions(id),
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_no INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'in_progress', -- in_progress | submitted | graded
  started_at TEXT NOT NULL, submitted_at TEXT, graded_at TEXT,
  score REAL, max_score REAL, correct_count INTEGER, wrong_count INTEGER, unanswered_count INTEGER,
  is_late INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_attempts_student ON assessment_attempts(student_user_id, assessment_id);
CREATE TABLE IF NOT EXISTS student_answers (
  id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
  selected_json TEXT NOT NULL DEFAULT '[]',
  is_correct INTEGER, awarded_points REAL, updated_at TEXT NOT NULL,
  UNIQUE (attempt_id, question_id)
);
CREATE TABLE IF NOT EXISTS grading_records (
  id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  question_id TEXT REFERENCES assessment_questions(id), graded_by TEXT REFERENCES users(id),
  kind TEXT NOT NULL DEFAULT 'auto', awarded_points REAL, note TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS regrading_events (
  id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL, version_id TEXT NOT NULL,
  actor_id TEXT REFERENCES users(id), reason TEXT NOT NULL,
  affected_attempts INTEGER NOT NULL DEFAULT 0, before_json TEXT, after_json TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS assessment_appeals (
  id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  question_id TEXT REFERENCES assessment_questions(id),
  student_user_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', -- open | answered | closed
  response TEXT, resolved_by TEXT, created_at TEXT NOT NULL, resolved_at TEXT
);

-- ===== الاشتراكات والدفع =====
CREATE TABLE IF NOT EXISTS teacher_payment_methods (
  id TEXT PRIMARY KEY, teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, label TEXT NOT NULL, instructions TEXT NOT NULL DEFAULT '',
  account_value TEXT, link_url TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS subscription_orders (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_method_id TEXT REFERENCES teacher_payment_methods(id),
  amount_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'awaiting_payment', -- awaiting_payment | proof_uploaded | under_review | confirmed | rejected | cancelled | expired
  reference TEXT UNIQUE, student_note TEXT,
  reviewed_by TEXT REFERENCES users(id), reviewed_at TEXT, reject_reason TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_teacher ON subscription_orders(course_id, status);
CREATE TABLE IF NOT EXISTS payment_proofs (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES subscription_orders(id) ON DELETE CASCADE, asset_id TEXT REFERENCES media_assets(id), transaction_ref TEXT, note TEXT, uploaded_by TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY, order_id TEXT REFERENCES subscription_orders(id), course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active', starts_at TEXT NOT NULL, ends_at TEXT, created_at TEXT NOT NULL
);

-- ===== النقاط =====
CREATE TABLE IF NOT EXISTS points_ledger (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT,
  points INTEGER NOT NULL, reason_key TEXT NOT NULL, source_type TEXT NOT NULL, source_id TEXT NOT NULL,
  note TEXT, created_at TEXT NOT NULL,
  UNIQUE (source_type, source_id, user_id)
);
CREATE TABLE IF NOT EXISTS leaderboard_settings (course_id TEXT PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE, is_visible INTEGER NOT NULL DEFAULT 1, display_mode TEXT NOT NULL DEFAULT 'masked');
CREATE TABLE IF NOT EXISTS badges (key TEXT PRIMARY KEY, name_ar TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT 'award');
CREATE TABLE IF NOT EXISTS achievements (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, badge_key TEXT NOT NULL REFERENCES badges(key), course_id TEXT, source_id TEXT, awarded_at TEXT NOT NULL, UNIQUE (user_id, badge_key, source_id));

-- ===== الدعم =====
CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY, scope TEXT NOT NULL DEFAULT 'platform', -- platform | teacher | academy
  scope_id TEXT, requester_user_id TEXT NOT NULL REFERENCES users(id),
  category TEXT NOT NULL, subject TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'new',        -- new | in_review | waiting_user | resolved | closed | escalated
  assignee_user_id TEXT REFERENCES users(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tickets_scope ON support_tickets(scope, scope_id, status);
CREATE TABLE IF NOT EXISTS ticket_messages (id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE, author_user_id TEXT REFERENCES users(id), body TEXT NOT NULL, is_staff INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ticket_attachments (id TEXT PRIMARY KEY, message_id TEXT NOT NULL REFERENCES ticket_messages(id) ON DELETE CASCADE, asset_id TEXT NOT NULL REFERENCES media_assets(id));
CREATE TABLE IF NOT EXISTS help_articles (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, audience TEXT NOT NULL, category TEXT NOT NULL, body_md TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, is_published INTEGER NOT NULL DEFAULT 1);

-- ===== النظام =====
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', link TEXT, read_at TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE TABLE IF NOT EXISTS notification_preferences (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, type TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'in_app', enabled INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (user_id, type, channel));
CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, actor_user_id TEXT REFERENCES users(id), action TEXT NOT NULL, entity_type TEXT, entity_id TEXT, meta_json TEXT NOT NULL DEFAULT '{}', ip TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- تفضيلات خصوصية المستخدم (مين يشوف إيه) — مفتاح/قيمة عشان نضيف من غير ترحيل
CREATE TABLE IF NOT EXISTS user_privacy (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, key));

-- ===== صفحات السؤال (لدمج/تقسيم صفحات PDF) =====
CREATE TABLE IF NOT EXISTS assessment_question_pages (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES media_assets(id),
  page_no INTEGER, position INTEGER NOT NULL DEFAULT 0
);
-- ===== فتح يدوي لمحتوى محدد =====
CREATE TABLE IF NOT EXISTS manual_unlocks (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, scope_type TEXT NOT NULL, scope_id TEXT NOT NULL,
  granted_by TEXT, note TEXT, created_at TEXT NOT NULL,
  UNIQUE (user_id, scope_type, scope_id)
);

-- ===== دعم الكورس (جوه الكورس نفسه) =====
CREATE TABLE IF NOT EXISTS course_support_settings (
  course_id TEXT PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  reply_hours TEXT NOT NULL DEFAULT '',
  reply_note TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- ===== بايتات الملفات الصغيرة جوه قاعدة البيانات =====
-- الصور وصوت التصحيح بتتخزن هنا كمان، فبتفضل موجودة بعد أي إعادة نشر.
CREATE TABLE IF NOT EXISTS media_blobs (
  asset_id TEXT PRIMARY KEY REFERENCES media_assets(id) ON DELETE CASCADE,
  data BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS wa_connections (
  owner_user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  owner_kind TEXT NOT NULL,
  phone TEXT, waba_id TEXT, phone_number_id TEXT,
  status TEXT NOT NULL DEFAULT 'disconnected',
  connected_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_messages (
  id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'student', is_on INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_automations (
  id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id TEXT, trigger_key TEXT NOT NULL, timing TEXT,
  audience_filter TEXT, recipient TEXT NOT NULL DEFAULT 'student',
  message_id TEXT, is_on INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_log (
  id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL, student_user_id TEXT NOT NULL,
  message_id TEXT, channel TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL, sent_at TEXT NOT NULL, error TEXT
);
CREATE TABLE IF NOT EXISTS wa_optins (
  phone TEXT PRIMARY KEY, user_id TEXT, source TEXT,
  opted_in_at TEXT NOT NULL, opted_out_at TEXT
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_kind TEXT NOT NULL DEFAULT 'admin', title TEXT NOT NULL, body TEXT NOT NULL,
  style_key TEXT NOT NULL DEFAULT 'glow', placement TEXT NOT NULL DEFAULT 'in',
  audience_json TEXT NOT NULL DEFAULT '{}', courses_json TEXT NOT NULL DEFAULT '[]',
  freq_mode TEXT NOT NULL DEFAULT 'once', freq_n INTEGER NOT NULL DEFAULT 1,
  starts_at TEXT, ends_at TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS announcement_views (
  announcement_id TEXT NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seen_count INTEGER NOT NULL DEFAULT 0, last_seen_at TEXT,
  PRIMARY KEY (announcement_id, user_id)
);

-- ===== حملات واتساب اليدوية + تقرير الطالب =====
CREATE TABLE IF NOT EXISTS wa_campaigns (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  course_id TEXT,
  recipient TEXT NOT NULL DEFAULT 'student',   -- student | guardian
  mode TEXT NOT NULL DEFAULT 'behind',         -- broadcast | latest | behind
  lecture_id TEXT,
  message_body TEXT NOT NULL DEFAULT '',
  filters_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_campaign_sends (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  student_user_id TEXT NOT NULL,
  target_kind TEXT NOT NULL DEFAULT 'student',
  target_phone TEXT,
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent',          -- sent | replied
  sent_at TEXT NOT NULL,
  reply_at TEXT,
  UNIQUE (campaign_id, student_user_id, target_kind)
);
CREATE TABLE IF NOT EXISTS wa_presets (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  filters_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_report_tokens (
  token TEXT PRIMARY KEY,
  student_user_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wallets (user_id TEXT PRIMARY KEY, balance_cents INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS wallet_txns (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL,
  amount_cents INTEGER NOT NULL, balance_after INTEGER NOT NULL,
  method_key TEXT, method_label TEXT, reference TEXT,
  course_id TEXT, order_id TEXT, status TEXT NOT NULL DEFAULT 'posted',
  actor_user_id TEXT, note TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wtx_user ON wallet_txns(user_id, created_at);
CREATE TABLE IF NOT EXISTS wallet_methods (
  id TEXT PRIMARY KEY, owner_user_id TEXT, owner_kind TEXT NOT NULL DEFAULT 'platform',
  kind TEXT NOT NULL, label TEXT NOT NULL, account_value TEXT,
  instructions TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wallet_topups (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  method_id TEXT NOT NULL, method_label TEXT, reference TEXT, note TEXT,
  proof_asset_id TEXT, status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by TEXT, reviewed_at TEXT, reject_reason TEXT, credited_txn_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_topups_status ON wallet_topups(status, created_at);
CREATE TABLE IF NOT EXISTS money_settings (
  user_id TEXT PRIMARY KEY, commission_rate REAL, plan TEXT, monthly_fee_cents INTEGER,
  direct_payments INTEGER, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payouts (
  id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  method_label TEXT, reference TEXT, paid_by TEXT, note TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sales (
  id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL, course_id TEXT, order_id TEXT,
  student_user_id TEXT, amount_cents INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'direct',
  commission_rate REAL NOT NULL DEFAULT 0, commission_cents INTEGER NOT NULL DEFAULT 0,
  commission_status TEXT NOT NULL DEFAULT 'accrued',
  created_at TEXT NOT NULL, UNIQUE(order_id)
);
CREATE TABLE IF NOT EXISTS lecture_nodes (
  id TEXT PRIMARY KEY, lecture_id TEXT NOT NULL, parent_id TEXT,
  position INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'section',
  content_item_id TEXT, assessment_id TEXT, is_visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_nodes_lecture ON lecture_nodes(lecture_id, parent_id, position);

CREATE TABLE IF NOT EXISTS freelancer_specialties (
  id TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  group_ar TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO freelancer_specialties (id, name_ar, group_ar, sort) VALUES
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
  ('fs_free', 'فريلانسر حر', 'أخرى', 24);
DELETE FROM freelancer_specialties WHERE id NOT IN ('fs_books', 'fs_graphic', 'fs_print', 'fs_shipping', 'fs_video', 'fs_motion', 'fs_studio', 'fs_voice', 'fs_audio', 'fs_script', 'fs_slides', 'fs_iddesign', 'fs_elearning', 'fs_scireview', 'fs_worksheets', 'fs_assistant', 'fs_proof', 'fs_translate', 'fs_marking', 'fs_support', 'fs_social', 'fs_marketing', 'fs_lms', 'fs_free');

CREATE TABLE IF NOT EXISTS freelancer_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  country TEXT,
  specialties_json TEXT NOT NULL DEFAULT '[]',
  years_experience INTEGER NOT NULL DEFAULT 0,
  bio TEXT,
  portfolio_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  submitted_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  decision_note TEXT,
  is_verified INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS governorates (
  id TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO governorates (id, name_ar, sort) VALUES
  ('gov_01', 'القاهرة', 1),
  ('gov_02', 'الجيزة', 2),
  ('gov_03', 'الإسكندرية', 3),
  ('gov_04', 'القليوبية', 4),
  ('gov_05', 'الشرقية', 5),
  ('gov_06', 'الدقهلية', 6),
  ('gov_07', 'البحيرة', 7),
  ('gov_08', 'المنوفية', 8),
  ('gov_09', 'الغربية', 9),
  ('gov_10', 'كفر الشيخ', 10),
  ('gov_11', 'دمياط', 11),
  ('gov_12', 'بورسعيد', 12),
  ('gov_13', 'الإسماعيلية', 13),
  ('gov_14', 'السويس', 14),
  ('gov_15', 'شمال سيناء', 15),
  ('gov_16', 'جنوب سيناء', 16),
  ('gov_17', 'بني سويف', 17),
  ('gov_18', 'الفيوم', 18),
  ('gov_19', 'المنيا', 19),
  ('gov_20', 'أسيوط', 20),
  ('gov_21', 'سوهاج', 21),
  ('gov_22', 'قنا', 22),
  ('gov_23', 'الأقصر', 23),
  ('gov_24', 'أسوان', 24),
  ('gov_25', 'البحر الأحمر', 25),
  ('gov_26', 'الوادي الجديد', 26),
  ('gov_27', 'مطروح', 27);

CREATE TABLE IF NOT EXISTS content_nodes (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES content_nodes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,                        -- folder | video | file | assignment | exam | text
  title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL DEFAULT '{}',
  media_asset_id TEXT REFERENCES media_assets(id),
  assessment_id TEXT,
  unlock_rule_id TEXT REFERENCES content_unlock_rules(id),
  description TEXT,
  gate_after INTEGER NOT NULL DEFAULT 1,     -- الواجب/الامتحان يقفل اللي بعده؟
  lock_on TEXT,                              -- submitted | completed
  lock_ref TEXT,                             -- العقدة اللي الشرط متعلق بيها
  is_published INTEGER NOT NULL DEFAULT 1,
  legacy_type TEXT,                          -- unit | lecture | section | content_items.type
  legacy_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_nodes_course ON content_nodes(course_id, parent_id, position);
CREATE UNIQUE INDEX IF NOT EXISTS idx_nodes_legacy ON content_nodes(legacy_id) WHERE legacy_id IS NOT NULL;

-- ===== خطط المنصة (باقات المدرس) =====
-- الخطة نفسها بيانات بيديرها الأدمن، مش ثوابت في الكود. الميزات مفاتيح،
-- والحدود أعمدة، والتطبيق بيقراها في كل طلب فالتغيير بيسري على طول.
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0,
  duration_days INTEGER,                 -- NULL = دايم
  course_limit INTEGER,                  -- NULL = بلا حد
  student_limit INTEGER,
  is_active INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  discount_pct INTEGER NOT NULL DEFAULT 0, -- نسبة الخصم، ٠ = مفيش
  cover_key TEXT,                          -- مفتاح الكوفر المرسوم بالكود
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_features (
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_on INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (plan_id, feature_key)
);
CREATE TABLE IF NOT EXISTS teacher_subscriptions (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES plans(id),
  starts_at TEXT NOT NULL,
  ends_at TEXT,                          -- NULL = دايم
  status TEXT NOT NULL DEFAULT 'active', -- active | expired | removed
  granted_by TEXT REFERENCES users(id),
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_teacher_subs_user ON teacher_subscriptions(teacher_user_id, created_at);
CREATE TABLE IF NOT EXISTS plan_requests (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES plans(id),
  status TEXT NOT NULL DEFAULT 'open',   -- open | done | rejected
  note TEXT,
  handled_by TEXT REFERENCES users(id),
  handled_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT);
CREATE TABLE IF NOT EXISTS support_faqs (id TEXT PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
