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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
