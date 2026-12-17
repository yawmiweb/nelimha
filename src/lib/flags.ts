/**
 * مفاتيح تشغيل المنصة.
 *
 * DEMO_ACCOUNTS: لوحة الحسابات التجريبية في صفحة الدخول.
 * مقفولة افتراضيًا: أي بيئة مش مضبوط فيها المتغير صريحًا بتشتغل من غير اللوحة،
 * وبيانات الدخول التجريبية مش بتتبعت للصفحة أصلًا. وقت الإطلاق بيتشال المتغير
 * من إعدادات الخادم، ومفيش أي تغيير في الكود.
 */
export const DEMO_ACCOUNTS_ENABLED = process.env.DEMO_ACCOUNTS === "1";

/**
 * تأكيد بيانات الاتصال (OTP): مقفول افتراضيًا وفي كل البيئات.
 * التفعيل مش بيشغّل إرسال أكواد لوحده — إرسال OTP غير منفّذ في المشروع،
 * ولازم يتضاف مزوّد إرسال حقيقي (واتساب أو SMS) الأول.
 */
export const CONTACT_VERIFICATION_ENABLED = process.env.CONTACT_VERIFICATION_ENABLED === "1";
export const CONTACT_VERIFICATION_PROVIDER = process.env.CONTACT_VERIFICATION_PROVIDER ?? "";
export const CONTACT_VERIFICATION_READY = CONTACT_VERIFICATION_ENABLED && Boolean(CONTACT_VERIFICATION_PROVIDER);


/**
 * شريط «نسخة تجريبية للعرض»: مفتاح واحد بيطفي الشريط من الموقع كله.
 * على قايمة الإطلاق: قبل التسليم النهائي يتضبط DEMO_BANNER=0 على الخادم،
 * أو يتشال المفتاح من الإعدادات، والشريط يختفي من كل الصفحات مرة واحدة.
 */
export const DEMO_BANNER_ENABLED = process.env.DEMO_BANNER !== "0";


/**
 * صفحة تأكيد بيانات الاتصال (/verify): مقفولة للجميع دلوقتي لأن مفيش مزوّد إرسال.
 * الصفحة موجودة وبتتفتح بمفتاح واحد لما يتوفر مزوّد SMS: CONTACT_VERIFICATION_PAGE=1.
 * وطول ما المفتاح مقفول: المسجّل اللي يفتح الرابط بالكتابة بيرجع لمساحته،
 * والزائر بيروح للدخول، ومفيش أي لينك ليها في الموقع.
 */
export const CONTACT_VERIFICATION_PAGE_ENABLED = process.env.CONTACT_VERIFICATION_PAGE === "1";
