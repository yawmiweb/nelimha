import Link from "next/link";
import { BRAND } from "@/brand/config";

export const metadata = { title: `مفيش نت | ${BRAND.nameAr}` };

export default function OfflinePage() {
  return (
    <main dir="rtl" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", background: BRAND.colors.cream }}>
      <div className="card" style={{ maxWidth: 460, textAlign: "center", display: "grid", gap: 14, padding: "28px 24px" }}>
        <svg aria-hidden width="52" height="52" viewBox="0 0 24 24" fill="none" stroke={BRAND.colors.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ justifySelf: "center" }}>
          <path d="M2 8.8a15 15 0 0 1 6.2-3.4M15.6 5.4A15 15 0 0 1 22 8.8" />
          <path d="M5.6 12.4a10.5 10.5 0 0 1 4-2.2M14.6 10.3a10.5 10.5 0 0 1 3.8 2.1" />
          <path d="M8.8 16a6 6 0 0 1 6.4 0" />
          <circle cx="12" cy="19.4" r=".9" fill={BRAND.colors.primary} stroke="none" />
          <path d="M3 3l18 18" stroke={BRAND.colors.danger} />
        </svg>
        <h1 style={{ margin: 0, fontSize: "1.15rem" }}>مفيش اتصال بالإنترنت</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.9 }}>
          النت فصل عندك دلوقتي. أول ما يرجع، افتح الصفحة تاني وكل حاجة هتظهر زي ما هي — محاضراتك وواجباتك ونتايجك محفوظة.
        </p>
        <Link href="/app" className="btn btn-primary" style={{ justifySelf: "center" }}>جرّب تاني</Link>
      </div>
    </main>
  );
}
