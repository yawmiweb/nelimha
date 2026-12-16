# NELIMHA — جرد الواجهة الكامل (نسخة أولى)

كل صفحة موجودة في الكود النهارده، بترتيب المشي اللي اتفقنا عليه. الملف ده بيتحدّث مع كل صفحة تتقفل: `[ ]` لسه، `[x]` اتقفلت واتأكدت بالقياس والسكرين.

مصدر الجرد: `find src/app -name page.tsx` على الريبو (69 مسار موجود فعلاً).

| # | الصفحة | المسار | الملف | عناصر تفاعلية | الحالة |
|---|---|---|---|---|---|

## 1. الصفحة العامة (Landing)

- [ ] `/` — مذاكرتك كلها في شجرة واحدة واضحة · 5 رابط · `src/app/page.tsx`

## 2. الدخول والتسجيل

- [ ] `/login` — تسجيل الدخول · 1 رابط, 1 فورم · `src/app/(auth)/login/page.tsx`
- [ ] `/signup` — أنشئ حسابك في نِلِمّها · 1 رابط · `src/app/(auth)/signup/page.tsx`
- [ ] `/signup/[role]` — {TITLES[role]} · 2 رابط, 1 فورم · `src/app/(auth)/signup/[role]/page.tsx`
- [ ] `/verify` — تأكيد رقم الهاتف · 1 رابط, 2 فورم · `src/app/(auth)/verify/page.tsx`

## 3. رئيسية الطالب

- [ ] `/app` — (بدون عنوان) · ساكنة · `src/app/app/page.tsx`
- [ ] `/app/student` — أهلًا {user.full_name.split(" ")[0]} 👋 · 7 رابط · `src/app/app/student/page.tsx`
- [ ] `/app/notifications` — الإشعارات · 1 فورم · `src/app/app/notifications/page.tsx`
- [ ] `/app/settings` — الإعدادات · 1 فورم · `src/app/app/settings/page.tsx`

## 4. اكتشف وصفحة الكورس

- [ ] `/courses` — الكورسات · 1 فورم · `src/app/courses/page.tsx`
- [ ] `/courses/[id]` — {course.title} · ساكنة · `src/app/courses/[id]/page.tsx`
- [ ] `/teachers` — المدرسون المعتمدون · ساكنة · `src/app/teachers/page.tsx`
- [ ] `/teachers/[id]` — {teacher.display_name} · 1 رابط · `src/app/teachers/[id]/page.tsx`
- [ ] `/help` — مركز المساعدة · ساكنة · `src/app/help/page.tsx`
- [ ] `/help/[slug]` — {article.title} · 2 رابط · `src/app/help/[slug]/page.tsx`

## 5. الدرس: الفيديو والمرفقات وشجرة المدرس

- [ ] `/app/student/courses` — كورساتي · 1 رابط · `src/app/app/student/courses/page.tsx`
- [ ] `/app/student/courses/[id]` — {course.title} · 2 رابط, 1 فورم · `src/app/app/student/courses/[id]/page.tsx`
- [ ] `/app/student/items/[id]` — (بدون عنوان) · ساكنة · `src/app/app/student/items/[id]/page.tsx`

## 6. الامتحان والواجب

- [ ] `/app/student/assessments/[id]` — (بدون عنوان) · 1 فورم · `src/app/app/student/assessments/[id]/page.tsx`
- [ ] `/app/student/attempts/[id]` — (بدون عنوان) · ساكنة · `src/app/app/student/attempts/[id]/page.tsx`
- [ ] `/app/student/results` — نتائجي · 1 رابط · `src/app/app/student/results/page.tsx`
- [ ] `/app/student/results/[id]` — النتيجة والتحليل · 1 فورم · `src/app/app/student/results/[id]/page.tsx`
- [ ] `/app/student/mistakes` — دفتر الأخطاء · 1 رابط · `src/app/app/student/mistakes/page.tsx`
- [ ] `/app/student/tasks` — مركز المهام · 1 رابط · `src/app/app/student/tasks/page.tsx`

## 7. بروفايل المدرس وبروفايل الطالب

- [ ] `/app/teacher/profile` — صفحتي العامة · 1 فورم · `src/app/app/teacher/profile/page.tsx`
- [ ] `/app/teacher/preview/profile` — {name} · ساكنة · `src/app/app/teacher/preview/profile/page.tsx`
- [ ] `/app/teacher/team` — الفريق والصلاحيات · 1 فورم · `src/app/app/teacher/team/page.tsx`
- [ ] `/app/teacher/support` — دعم المدرس · 2 رابط · `src/app/app/teacher/support/page.tsx`

## 8. المحفظة والدفع

- [ ] `/app/student/wallet` — المحفظة · 1 رابط, 1 فورم · `src/app/app/student/wallet/page.tsx`
- [ ] `/app/student/subscribe/[courseId]` — الاشتراك في الكورس · 1 رابط, 2 فورم · `src/app/app/student/subscribe/[courseId]/page.tsx`
- [ ] `/app/student/orders/[id]` — طلب الاشتراك · 1 رابط, 1 فورم · `src/app/app/student/orders/[id]/page.tsx`
- [ ] `/app/teacher/wallet` — فلوسي · 5 فورم · `src/app/app/teacher/wallet/page.tsx`
- [ ] `/app/teacher/payments` — طرق الدفع · 2 فورم · `src/app/app/teacher/payments/page.tsx`
- [ ] `/app/teacher/orders` — طلبات الاشتراك · 2 فورم · `src/app/app/teacher/orders/page.tsx`

## 9. لوحة المدرس

- [ ] `/app/teacher` — لا طلبات معلقة · 9 رابط · `src/app/app/teacher/page.tsx`
- [ ] `/app/teacher/courses` — كورساتي · 1 فورم · `src/app/app/teacher/courses/page.tsx`
- [ ] `/app/teacher/courses/[id]` — (بدون عنوان) · 9 فورم · `src/app/app/teacher/courses/[id]/page.tsx`
- [ ] `/app/teacher/lectures/[id]` — (بدون عنوان) · 5 فورم · `src/app/app/teacher/lectures/[id]/page.tsx`
- [ ] `/app/teacher/assessments/[id]` — (بدون عنوان) · 11 فورم · `src/app/app/teacher/assessments/[id]/page.tsx`
- [ ] `/app/teacher/assessments/[id]/attempts` — لا محاولات بعد · 1 فورم · `src/app/app/teacher/assessments/[id]/attempts/page.tsx`
- [ ] `/app/teacher/students` — طلابي · ساكنة · `src/app/app/teacher/students/page.tsx`
- [ ] `/app/teacher/stats` — (بدون عنوان) · ساكنة · `src/app/app/teacher/stats/page.tsx`
- [ ] `/app/teacher/announcements` — إعلاناتي · ساكنة · `src/app/app/teacher/announcements/page.tsx`
- [ ] `/app/teacher/whatsapp` — واتساب · ساكنة · `src/app/app/teacher/whatsapp/page.tsx`
- [ ] `/app/teacher/whatsapp/send` — حملة واتساب · ساكنة · `src/app/app/teacher/whatsapp/send/page.tsx`
- [ ] `/app/teacher/preview/course/[id]` — {course.title} · ساكنة · `src/app/app/teacher/preview/course/[id]/page.tsx`
- [ ] `/app/teacher/preview/lecture/[id]` — (بدون عنوان) · ساكنة · `src/app/app/teacher/preview/lecture/[id]/page.tsx`

## 10. لوحة الأدمن

- [ ] `/app/admin` — نظرة عامة · 5 رابط · `src/app/app/admin/page.tsx`
- [ ] `/app/admin/queue` — قائمة الانتظار والمراجعة · 3 زرار, 1 فورم · `src/app/app/admin/queue/page.tsx`
- [ ] `/app/admin/users` — المستخدمون والأدوار · 2 فورم · `src/app/app/admin/users/page.tsx`
- [ ] `/app/admin/courses` — الكورسات · 1 فورم · `src/app/app/admin/courses/page.tsx`
- [ ] `/app/admin/catalog` — الكتالوج التعليمي · 1 فورم · `src/app/app/admin/catalog/page.tsx`
- [ ] `/app/admin/wallet` — الفلوس · 8 فورم · `src/app/app/admin/wallet/page.tsx`
- [ ] `/app/admin/whatsapp` — واتساب المنصة · ساكنة · `src/app/app/admin/whatsapp/page.tsx`
- [ ] `/app/admin/whatsapp/send` — حملة واتساب · ساكنة · `src/app/app/admin/whatsapp/send/page.tsx`
- [ ] `/app/admin/tickets` — الدعم المركزي · 1 فورم · `src/app/app/admin/tickets/page.tsx`
- [ ] `/app/admin/announcements` — الإعلانات · ساكنة · `src/app/app/admin/announcements/page.tsx`
- [ ] `/app/admin/audit` — سجل التدقيق · ساكنة · `src/app/app/admin/audit/page.tsx`
- [ ] `/app/admin/stats` — (بدون عنوان) · ساكنة · `src/app/app/admin/stats/page.tsx`

## 11. الجروبات والفوروم

_مفيش صفحات لسه — البند ده محتاج بناء._


## 12. تطبيق الموبايل (PWA)

_مفيش صفحات لسه — البند ده محتاج بناء._


## ملحق: ولي الأمر والدعم والتقرير

- [ ] `/app/parent` — متابعة الأبناء · 1 رابط · `src/app/app/parent/page.tsx`
- [ ] `/app/parent/children/[id]` — (بدون عنوان) · 1 رابط · `src/app/app/parent/children/[id]/page.tsx`
- [ ] `/app/parent/link` — ربط طالب · 3 فورم · `src/app/app/parent/link/page.tsx`
- [ ] `/app/parent/results/[attemptId]` — نتيجة الطالب · ساكنة · `src/app/app/parent/results/[attemptId]/page.tsx`
- [ ] `/app/support` — الدعم · 1 فورم · `src/app/app/support/page.tsx`
- [ ] `/app/support/[id]` — (بدون عنوان) · 1 فورم · `src/app/app/support/[id]/page.tsx`
- [ ] `/r/[token]` — {data.student.full_name} · ساكنة · `src/app/r/[token]/page.tsx`
- [ ] `/app/retired` — الدور ده متوقف مؤقتًا · 2 رابط · `src/app/app/retired/page.tsx`

## مسارات مش داخلة في الترتيب (مراجعة)

- [ ] `/app/student/points` — النقاط والأوائل
- [ ] `/app/student/settings` — الإعدادات والخصوصية

---

## بنود متفق عليها ومالهاش شاشة في الكود (تتبني لما نوصلها)

- [ ] **مشغل الفيديو** — صفحة/مكوّن مستقل: عمودي صغير جوه الصفحة، وملء الشاشة أفقي لما يتكبّر (صفحة 5).
- [ ] **عارض PDF بقلم وتظليل** — تعليقات محفوظة لكل طالب لكل ملف (صفحة 5).
- [ ] **الشاشة المقسومة** (فيديو + ملف جانب بعض) (صفحة 5).
- [ ] **شاشة تعريف الامتحان** — ٦ بلاطات إحصاء بـ«؟» لكل واحدة، القواعد، تجربة رفع صورة، وزرار البدء مع سبب التعطيل (صفحة 6).
- [ ] **ملف المتقدم الكامل** — `/app/admin/queue/[id]` بكل بياناته ومرفقاته وتاريخه وقراره (صفحة 10).
- [ ] **أكواد السنتر** — شاشة المدرس لتوليد وطباعة الأكواد، وشاشة الطالب للتفعيل، وسجل الاستخدام (صفحة 8/9).
- [ ] **الكتب والستوري** — طلب الكتاب، شراؤه، وشكل الستوري (صفحة جديدة بعد 8).
- [ ] **الفريلانسر** — السوق والضمان والتحرير (صفحة جديدة).
- [ ] **الجروبات والفوروم** — مفيش ولا مسار لسه (بند 11).
- [ ] **PWA** — manifest وأيقونات وشل أوفلاين (بند 12).
- [ ] **إعدادات المدرس والطالب بنفس قالب إعدادات الأدمن** — الصفحة موجودة (`/app/settings`, `/app/student/settings`) بس القالب لسه قديم.
- [ ] **طلب الكورس وتفعيله والاشتراك** — موجود (`/app/student/subscribe/[courseId]`) ومحتاج يتراجع على قالب واحد.

---

## نموذج تفصيل الصفحة (زي ما كل صفحة هتتكتب لما نوصلها)

### صفحة 1 — `/` (الصفحة العامة) — الحالة: شغّالة، مش مقفولة

| العنصر | النوع | بيروح فين | حالة |
|---|---|---|---|
| شعار نِلِمّها | رابط | `/` | شغّال |
| الكورسات / المدرسون / المساعدة | روابط | `/courses`, `/teachers`, `/help` | شغّالة (بتختفي على الموبايل) |
| الدخول إلى حسابي / حسابي | زرار | `/app` | شغّال |
| ابدأ كطالب | زرار | `/signup/student` | شغّال |
| انضم كمدرس | زرار | `/signup/teacher` | شغّال |
| عندك حساب؟ دخول | رابط | `/login` | شغّال |
| كارت المحاضرة (الغلاف) | عرض فقط | — | مش زرار، صح |
| كل الكورسات | زرار | `/courses` | شغّال |
| ادخل بحساب تجريبي | زرار | `/login` | شغّال |
| أنشئ حسابك | زرار | `/signup` | شغّال |

مقاسات مقفولة: 390 (docW=390، العمود من الطرف للطرف)، 1440 (docW=1425، عمود 1180 في النص، فراغ 123 يمين و123 شمال).
