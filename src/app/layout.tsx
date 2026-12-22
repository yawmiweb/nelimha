import { BRAND } from "@/brand/config";
import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import { CopyLock } from "@/components/CopyLock";
import { KashidaText } from "@/components/KashidaText";
import { PwaRegister } from "@/components/PwaRegister";
import { BootSplashKiller } from "@/components/BootSplash";

export const metadata: Metadata = {
  title: `${BRAND.nameAr} | ${BRAND.tagline}`,
  description: "منصة تعليمية للثانوية المصرية: كورسات، محاضرات، واجبات وامتحانات مصورة، تصحيح ونتائج، ومتابعة لولي الأمر.",
  applicationName: BRAND.nameAr,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: BRAND.nameAr, statusBarStyle: "default" },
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
        {/* أول رسم للصفحة: خلفية المنصة + الشعار والاسم، بتتشال أول ما المحتوى يبان */}
        <div id="boot-splash" aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 90, background: "var(--bg, #FDFAF5)", display: "grid", placeItems: "center", pointerEvents: "none" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 900, fontSize: "1.2rem", color: "var(--ink, #221B33)" }}>
            <span style={{ width: 42, height: 42, borderRadius: 13, background: "linear-gradient(150deg, #a98bff, #8859ff)", color: "#fff", display: "grid", placeItems: "center", fontSize: "1.15rem", fontWeight: 900, boxShadow: "0 8px 18px rgba(136,89,255,.35)" }}>ن</span>
            <span>نلمهــا</span>
          </div>
        </div>
        <BootSplashKiller />
        {children}</body>
    </html>
  );
}
