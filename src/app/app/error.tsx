"use client";
import Link from "next/link";

/** حدود الخطأ العامة: أي عطل في الصفحة يعرض حالة عربية بدل شاشة المتصفح الإنجليزية. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page" style={{ maxWidth: 640, margin: "0 auto", padding: "56px 20px" }}>
      <div className="card card-pad stack gap-12" style={{ textAlign: "center" }}>
        <div className="badge badge-danger" style={{ alignSelf: "center" }}>مشكلة مؤقتة</div>
        <h1 style={{ fontSize: "1.35rem", margin: 0 }}>حصل خطأ وإحنا بنحمّل الصفحة</h1>
        <p className="muted small" style={{ margin: 0 }}>
          جرّب تحمّل الصفحة تاني. لو المشكلة فضلت، ارجع للرئيسية وكمّل من هناك — بياناتك محفوظة.
        </p>
        <p className="xs muted" style={{ margin: 0 }}>
          لو الصفحة دي بتظهر في كل حاجة، يبقى الموقع محتاج تحديث قاعدة البيانات، والإدارة بتشوفها في السجل على طول.
        </p>
        <div className="row gap-8" style={{ justifyContent: "center", marginTop: 6 }}>
          <button type="button" className="btn btn-primary" onClick={() => reset()}>حمّل تاني</button>
          <Link href="/app" className="btn btn-outline">الرئيسية</Link>
          <Link href="/help" className="btn btn-ghost">المساعدة</Link>
        </div>
      </div>
    </div>
  );
}
