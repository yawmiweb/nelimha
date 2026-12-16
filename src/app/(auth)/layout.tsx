import Link from "next/link";
import { TestModeBanner } from "@/components/TestModeBanner";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <TestModeBanner slim />
      <div style={{ maxWidth: 1100, width: "100%", margin: "0 auto", padding: "18px", minWidth: 0 }}>
        <header className="row between" style={{ marginBottom: 18 }}>
          <Link href="/" className="brand-lg"><span className="brand-mark-lg">ن</span> نِلِمّهــا</Link>
          <Link href="/" className="btn btn-ghost btn-sm">الرئيسية</Link>
        </header>
        <main className="auth-main" style={{ display: "grid", placeItems: "start center", paddingBottom: 40, minWidth: 0 }}>{children}</main>
      </div>
    </div>
  );
}
