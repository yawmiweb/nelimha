import Link from "next/link";

/** صفحة غير موجودة جوه التطبيق، بنفس شكل الصفحات ومعه طريق رجوع. */
export default function AppNotFound() {
  return (
    <div className="page">
      <div className="card card-pad stack gap-12" style={{ textAlign: "center", maxWidth: 560, margin: "24px auto" }}>
        <div className="badge badge-brand" style={{ alignSelf: "center" }}>404</div>
        <h1 style={{ fontSize: "1.3rem", margin: 0 }}>الصفحة مش موجودة</h1>
        <p className="muted small" style={{ margin: 0 }}>
          الرابط اللي فتحته قديم أو اتغيّر. ارجع للرئيسية أو افتح كورساتك من الشريط.
        </p>
        <div className="row gap-8 wrap act-stack" style={{ justifyContent: "center", marginTop: 6 }}>
          <Link href="/app" className="btn btn-primary">الرئيسية</Link>
          <Link href="/courses" className="btn btn-outline">الكورسات</Link>
          <Link href="/help" className="btn btn-outline">المساعدة</Link>
        </div>
      </div>
    </div>
  );
}
