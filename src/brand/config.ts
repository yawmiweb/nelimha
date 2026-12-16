/**
 * هوية المنصة في مكان واحد.
 * تغيير اللوجو أو الأيقونة أو الاسم أو رقم الإدارة = تعديل هنا أو في إعدادات
 * الخادم، من غير لمس أي صفحة.
 */

export const BRAND = {
  nameAr: process.env.BRAND_NAME_AR ?? "نِلِمّها",
  nameEn: process.env.BRAND_NAME_EN ?? "Nelimha",
  tagline: process.env.BRAND_TAGLINE ?? "كل اللي يخص مذاكرتك في مكان واحد",
  description: "منصة تعليمية للثانوية العامة: كورسات، امتحانات، متابعة، ومحفظة.",
  /** مسارات الأصول — كلها من public/، وبتتبدّل من غير كود. */
  assets: {
    logo: process.env.BRAND_LOGO ?? "/icon.svg",
    icon: process.env.BRAND_ICON ?? "/icon.svg",
    favicon: process.env.BRAND_FAVICON ?? "/icon.svg",
    fontsDir: "/fonts",
    appImages: { og: process.env.BRAND_OG_IMAGE ?? "/icon.svg" },
  },
  /** نفس توكنز globals.css — المرجع للكود اللي بيحتاج اللون كقيمة. */
  colors: {
    primary: "#8859FF",
    primarySoft: "#F6F1FF",
    cream: "#FDFAF5",
    peach: "#F9E3D5",
    ink: "#1B1725",
    danger: "#c45751",
  },
  /** ألوان الـ PWA — بتتقرأ في manifest.webmanifest. */
  pwa: { theme: "#8859FF", background: "#FDFAF5", lang: "ar", dir: "rtl", startUrl: "/app" },
} as const;

/** هوية الإدارة وبيانات الحسابات المزروعة — من إعدادات الخادم، مش من الكود. */
export const ADMIN_IDENTITY = {
  email: process.env.ADMIN_EMAIL ?? "admin@demo.nelimha.app",
  phone: process.env.ADMIN_PHONE ?? "01000000099",
  name: process.env.ADMIN_NAME ?? "إدارة نِلِمّها",
};

/** هل الحساب المزروع ده تجريبي؟ (بيستخدمه البذر فقط) */
export const DEMO_DOMAIN = process.env.DEMO_EMAIL_DOMAIN ?? "demo.nelimha.app";
