"use client";

import Link from "next/link";

/**
 * صفحة خطأ مفهومة بدل 500 فاضي: لو قاعدة البيانات ناقصة تحديث، بتقول كده
 * بالعربي وبتدي المشرف الخطوة اللي يعملها، وباقي الأخطاء بتظهر برسالة عامة.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const needsSchema = /schema|ناقص|قاعدة البيانات محتاجة/i.test(error?.message ?? "");
  return (
    <div className="page" style={{ maxWidth: 620, margin: "60px auto" }}>
      <div className="card card-pad stack gap-12">
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>
          {needsSchema ? "الموقع محتاج تحديث قاعدة البيانات" : "حصلت مشكلة مؤقتة"}
        </h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.8 }}>
          {needsSchema
            ? "قاعدة البيانات ناقصة جداول أو أعمدة المنصة محتاجاها. المشرف بيشغّل خطوة تحديث المخطط مرة واحدة وبعدها الصفحة بترجع طبيعية."
            : "حاول تاني بعد لحظات. لو المشكلة فضلت، الإدارة هتشوفها في السجل."}
        </p>
        <div className="row gap-8">
          <button className="btn btn-outline btn-sm" onClick={() => reset()}>حاول تاني</button>
          <Link className="btn btn-outline btn-sm" href="/">الرئيسية</Link>
        </div>
      </div>
    </div>
  );
}
