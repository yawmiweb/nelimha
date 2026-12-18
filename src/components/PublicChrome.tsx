import Link from "next/link";
import { kashida } from "@/lib/kashida";
import { getSessionUser } from "@/lib/auth";
import { PhoneMenu } from "@/components/PhoneMenu";
import { HeaderDate } from "@/components/HeaderDate";

export async function PublicHeader() {
  const user = await getSessionUser();
  return (
    <header className="public-header">
      <div className="container public-nav">
        <PhoneMenu />
        <Link href="/" className="brand-lg">
          <span className="brand-mark-lg">ن</span>
          <span>نلمهــا</span>
        </Link>
        <nav className="row gap-16 hide-mobile" style={{ marginInlineStart: 18 }}>
          <Link href="/courses" className="navlink">{kashida("الكورسات")}</Link>
          <Link href="/teachers" className="navlink">{kashida("المدرسون")}</Link>
          <Link href="/help" className="navlink">{kashida("المساعدة")}</Link>
        </nav>
        <div className="row gap-8" style={{ marginInlineStart: "auto" }}>
          <HeaderDate />
          {user ? (
            <Link href="/app" className="btn btn-primary btn-sm">{kashida("حسابي")}</Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">{kashida("دخول")}</Link>
              <Link href="/signup" className="btn btn-primary btn-sm">{kashida("إنشاء حساب")}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export async function PublicFooter() {
  const user = await getSessionUser();
  return (
    <footer className="site-footer">
      <div className="container row between wrap gap-16">
        <div>
          <div className="brand-lg" style={{ fontSize: "1rem" }}><span className="brand-mark-lg" style={{ width: 30, height: 30, borderRadius: 9, fontSize: ".9rem" }}>ن</span> نلمهــا</div>
          <p className="small" style={{ marginTop: 6 }}>كل اللي يخص مذاكرتك في مكان واحد.</p>
        </div>
        <div className="row gap-16 wrap small">
          <Link href="/courses">{kashida("الكورسات")}</Link>
          <Link href="/teachers">{kashida("المدرسون")}</Link>
          <Link href="/help">{kashida("مركز المساعدة")}</Link>
          <Link href={user ? "/app" : "/login"}>{kashida(user ? "حسابي" : "تسجيل الدخول")}</Link>
        </div>
        <p className="xs" style={{ maxWidth: 420 }}>نسخة تجريبية للعرض — البيانات تعليمية تجريبية وليست بيانات أشخاص حقيقيين. الدفع يدوي عبر طرق الدفع التي يحددها المدرس.</p>
      </div>
    </footer>
  );
}
