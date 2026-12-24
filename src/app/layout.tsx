import { BRAND } from "@/brand/config";
import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import { CopyLock } from "@/components/CopyLock";
import { KashidaText } from "@/components/KashidaText";
import { PwaRegister } from "@/components/PwaRegister";
import { BootSplash } from "@/components/BootSplash";

// عنوان الموقع الأساسي: كارت المشاركة لازم يطلع بلينك كامل، مش مسار نسبي،
// وإلا واتساب وتويتر بيعرضوا مربع فاضي.
const SITE_URL = process.env.APP_BASE_URL ?? "https://nelimha.onrender.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${BRAND.nameAr} | ${BRAND.tagline}`,
  description: "منصة تعليمية للثانوية المصرية: كورسات، محاضرات، واجبات وامتحانات مصورة، تصحيح ونتائج، ومتابعة لولي الأمر.",
  applicationName: BRAND.nameAr,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: BRAND.nameAr, statusBarStyle: "default" },
  // صورة المشاركة: كارت 1200x630 بالهوية، بدل ما اللينك يطلع صندوق فاضي على واتساب
  openGraph: {
    type: "website",
    siteName: BRAND.nameAr,
    title: `${BRAND.nameAr} | ${BRAND.tagline}`,
    description: BRAND.description,
    locale: "ar_EG",
    images: [{ url: BRAND.assets.appImages.og, width: 1200, height: 630, alt: BRAND.nameAr }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.nameAr} | ${BRAND.tagline}`,
    description: BRAND.description,
    images: [BRAND.assets.appImages.og],
  },
};
export const viewport: Viewport = {
  themeColor: "#8859FF",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

// بيحدد الوضع قبل أول رسم عشان ما يحصلش وميض بين الفاتح والغامق.
import { APPEARANCE_SCRIPT } from "@/lib/appearance";

const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )nelimha_theme=([^;]+)/);var t=m?decodeURIComponent(m[1]):"light";var sys=(t==="system");var mq=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null;if(sys){t=(mq&&mq.matches)?"dark":"light";}document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light");if(sys&&mq){var f=function(e){document.documentElement.setAttribute("data-theme",e.matches?"dark":"light");};try{mq.addEventListener("change",f);}catch(e){mq.addListener(f);}}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} /></head>
      <body><CopyLock /><KashidaText /><PwaRegister />
        <BootSplash />
        {children}</body>
    </html>
  );
}
