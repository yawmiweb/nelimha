import { BRAND } from "@/brand/config";
import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.nameAr} | ${BRAND.tagline}`,
  description: "منصة تعليمية للثانوية المصرية: كورسات، محاضرات، واجبات وامتحانات مصورة، تصحيح ونتائج، ومتابعة لولي الأمر.",
  applicationName: BRAND.nameAr,
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  themeColor: "#8859FF",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

// بيحدد الوضع قبل أول رسم عشان ما يحصلش وميض بين الفاتح والغامق.
const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )nelimha_theme=([^;]+)/);var t=m?decodeURIComponent(m[1]):"system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.setAttribute("data-theme","dark");else if(t==="light")document.documentElement.setAttribute("data-theme","light");}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>{children}</body>
    </html>
  );
}
