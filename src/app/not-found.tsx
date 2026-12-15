import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page" style={{ maxWidth: 620, margin: "0 auto", padding: "48px 20px" }}>
      <div className="card card-pad stack gap-12" style={{ textAlign: "center" }}>
        <div className="badge badge-brand" style={{ alignSelf: "center" }}>404</div>
        <h1 style={{ fontSize: "1.4rem", margin: 0 }}>الصفحة مش موجودة</h1>
        <p className="muted small" style={{ margin: 0 }}>
          الرابط اللي فتحته قديم أو اتغيّر. ارجع للرئيسية أو افتح كورساتك من الشريط.
        </p>
        <div className="row gap-8" style={{ justifyContent: "center", marginTop: 6 }}>
          <Link href="/app/student" className="btn btn-primary">الرئيسية</Link>
          <Link href="/courses" className="btn btn-outline">الكورسات</Link>
          <Link href="/help" className="btn btn-ghost">المساعدة</Link>
        </div>
      </div>
    </div>
  );
}
