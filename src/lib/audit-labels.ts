/**
 * تسميات عمليات سجل التدقيق — مصدر واحد. أي عملية جديدة لازم تتضاف هنا،
 * والحارس scripts/check-audit-labels.mjs بيفشّل البيلد لو ظهرت عملية من غير تسمية عربية.
 */
export const ACTION_LABELS: Record<string, string> = {
  "auth.login": "تسجيل دخول",
  "auth.demo_login": "دخول بحساب تجريبي",
  "auth.logout": "خروج",
  "auth.signup": "تسجيل حساب جديد",
  "auth.password_reset": "استعادة كلمة مرور",
  "auth.password_reset_set": "تعيين كلمة مرور جديدة",
  "auth.phone_verified": "تأكيد رقم هاتف",
  "user.update": "تعديل بيانات حساب",
  "role.grant": "منح دور",
  "settings.profile": "تعديل الملف الشخصي",
  "settings.privacy": "تعديل الخصوصية",
  "settings.points": "تعديل إعدادات النقاط",
  "settings.update": "تعديل الإعدادات",
  "course.create": "إنشاء كورس",
  "course.update": "تعديل كورس",
  "course.publish": "نشر كورس",
  "course.unpublish": "إلغاء نشر كورس",
  "course.support.update": "تعديل بيانات دعم الكورس",
  "course.cover": "تغيير غلاف الكورس",
  "course.schedule": "تعديل جدول النزول",
  "course.release_all": "تحديد موعد نزول شامل",
  "lecture.release": "تعديل موعد نزول محاضرة",
  "content.add": "إضافة عنصر محتوى",
  "content.node.add": "إضافة عنصر في الشجرة",
  "content.node.delete": "حذف عنصر من الشجرة",
  "content.node.gate": "تعديل شرط فتح عنصر",
  "content.node.lock": "قفل عنصر",
  "content.node.publish": "نشر عنصر",
  "content.node.reorder": "إعادة ترتيب عناصر",
  "content.unlock_rule": "تعديل قاعدة الفتح",
  "content.manual_unlock": "فتح محتوى يدويًا",
  "assessment.create": "إنشاء تقييم",
  "assessment.unpublish": "إلغاء نشر تقييم",
  "assessment.pdf_ingest": "رفع أسئلة من PDF",
  "assessment.pages_ingest": "رفع صفحات أسئلة",
  "assessment.paste_split": "لصق أسئلة وتقسيمها",
  "assessment.question_image": "إضافة صورة سؤال",
  "order.confirm": "تأكيد طلب اشتراك",
  "order.reject": "رفض طلب اشتراك",
  "order.approve": "تأكيد طلب اشتراك",
  "review.approve": "اعتماد حساب",
  "verification.approved": "اعتماد حساب",
  "verification.rejected": "رفض حساب",
  "verification.needs_info": "طلب استكمال بيانات",
  "storage_plan.create": "إضافة خطة تخزين",
  "storage_plan.update": "تعديل خطة تخزين",
  "storage_plan.disable": "إيقاف خطة تخزين",
  "storage.approve": "اعتماد اشتراك تخزين",
  "storage_pool.update": "تعديل رصيد مساحة المنصة",
  "storage.reject": "رفض اشتراك تخزين",
  "review.reject": "رفض حساب",
  "ticket.reply": "رد على تذكرة",
  "ticket.status": "تغيير حالة تذكرة",
  "rating.create": "تقييم مدرس",
  "catalog.add_subject": "إضافة مادة للكتالوج",
  "demo_conversation_seed": "تجهيز محادثة تجريبية",
  "oneoff.fix_stages": "إصلاح أسماء المراحل والصفوف",
  "oneoff.fix_grade_map": "إصلاح ربط الصفوف",
  "oneoff.catalog_fix": "إصلاح الكتالوج",
  "oneoff.remove_test_subject": "شيل مادة اختبار",
  "oneoff.unlock_gates_reset": "تصفير شروط الفتح",
  "oneoff.delete_demo_tickets": "حذف تذاكر تجريبية",
  "oneoff.add_student_profile_columns": "إضافة أعمدة ملف الطالب",
  "oneoff.add_teacher_profile_extras": "إضافة أعمدة ملف المدرس",
};

/** اسم العملية بالعربي. مفيش إنجليزي بيطلع للواجهة تحت أي ظرف. */
export function actionLabel(action?: string | null, entityType?: string | null): string {
  if (action && ACTION_LABELS[action]) return ACTION_LABELS[action];
  const prefix = String(action ?? "").split(".")[0];
  const byPrefix: Record<string, string> = {
    auth: "تسجيل دخول", user: "تعديل حساب", role: "صلاحيات", settings: "إعدادات",
    course: "كورس", content: "محتوى", assessment: "تقييم", order: "طلب اشتراك",
    review: "مراجعة حساب", verification: "قرار تحقق", ticket: "تذكرة دعم",
    rating: "تقييم مدرس", catalog: "الكتالوج", oneoff: "إجراء إداري",
  };
  if (byPrefix[prefix]) return byPrefix[prefix];
  return `عملية على ${String(entityType ?? "عنصر")}`;
}
