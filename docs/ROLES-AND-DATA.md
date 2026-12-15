# الأدوار والصلاحيات ومخطط البيانات

## مصفوفة الأدوار (ملخص)

| القدرة | طالب | ولي أمر | مدرس | فريق مدرس | أكاديمية | إدارة | دعم |
| --- | --- | --- | --- | --- | --- | --- | --- |
| تسجيل/دخول + تأكيد هاتف | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| تقديم طلب ومراجعة | يقدّم | — | يقدّم | — | يقدّم | يراجع/يعتمد | يرى |
| تصفح الكتالوج والكورسات المنشورة | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| إنشاء كورس/وحدات/محاضرات | — | — | ✅ | بصلاحية `content` | ✅ | — | — |
| رفع PDF/فيديو/ملفات | — | — | ✅ | بصلاحية `content` | ✅ | — | — |
| إنشاء تقييم ومفتاح إجابة ونشر | — | — | ✅ | بصلاحية `exams` | ✅ | — | — |
| حل تقييم | مشترك فقط | — | معاينة فقط | — | — | — | — |
| تصحيح يدوي/اعتراضات | — | — | ✅ | بصلاحية `grading` | ✅ | — | — |
| رؤية نتائج طالب | نفسه | أبناؤه المرتبطون فقط | طلاب كورساته | بصلاحية `students` | كورساتها | كل المنصة (بسجل) | لا |
| مراجعة طلبات الدفع | — | — | ✅ | بصلاحية `payments` | ✅ | مراقبة | — |
| تذاكر الدعم المركزي | ينشئ | ينشئ | ينشئ | — | ينشئ | يدير | يدير |
| تذاكر دعم المدرس | ينشئ | — | يدير | بصلاحية `support` | — | — | — |
| سجل التدقيق | — | — | — | — | — | ✅ | قراءة |
| منح أدوار | — | — | — | — | — | ✅ | — |

الصلاحيات تُفحص في الخادم عبر `coursePermissions()` و`assertCourseManager()`، وليس بإخفاء عناصر الواجهة.

## الجداول الأساسية (٤٢ جدولًا)

**المستخدمون:** users, roles, user_roles, sessions, otp_codes
**الكتالوج:** education_systems, academic_years, grade_levels, branches, subjects
**الملفات:** media_assets (سياسة وصول: private/course/question/public)
**الطلاب وأولياء الأمور:** student_profiles, student_subjects, parent_profiles, parent_student_links, verification_requests, approval_history
**المدرس/الأكاديمية:** teacher_profiles, academy_profiles, academy_branches, academy_members, teacher_team_members, teacher_support_channels
**المحتوى:** courses, course_units, lectures, lecture_sections, content_items, video_chapters, content_unlock_rules, content_completions, enrollments, manual_unlocks
**التقييمات:** assessments, assessment_versions, assessment_questions, assessment_question_pages, answer_key_history, assessment_attempts, student_answers, grading_records, regrading_events, assessment_appeals
**الدفع:** teacher_payment_methods, subscription_orders, payment_proofs, subscriptions
**النقاط:** points_ledger, leaderboard_settings, badges, achievements
**الدعم:** support_tickets, ticket_messages, ticket_attachments, help_articles
**النظام:** notifications, notification_preferences, audit_logs, app_settings

المخطط الكامل مع القيود والفهارس: `src/lib/schema.sql`.

## الرحلة الأساسية (مُختبرة E2E)
طالب مقبول ← يفتح كورسًا مشتركًا به ← يفتح واجبًا ← يبدأ محاولة ← يحل ١٠ أسئلة (حفظ تلقائي) ← يسلّم ← يُصحَّح آليًا ← نتيجة وتحليل لكل سؤال ← إشعار الطالب وولي الأمر ← فتح فيديو الحل بعد التسليم ← فتح المحاضرة الثانية بعد ٦٠٪ في الامتحان.
