import { TriangleAlert } from "lucide-react";

/**
 * شريط تحذير ظاهر في الموقع العام وصفحة الدخول: ده نموذج تجريبي عام
 * ببيانات وهمية، وممنوع إدخال أي بيانات حقيقية فيه.
 */
export function TestModeBanner({ compact = false, slim = false }: { compact?: boolean; slim?: boolean }) {
  return (
    <div
      role="alert"
      style={{
        background: "#FEF3C7",
        borderBottom: "2px solid #F59E0B",
        color: "#7C2D12",
      }}
    >
      <div
        className="container"
        style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: compact ? "8px 14px" : "10px 14px" }}
      >
        <TriangleAlert size={compact ? 17 : 20} style={{ flex: "0 0 auto", marginTop: 2 }} />
        {slim ? (
          <strong style={{ fontSize: "0.78rem", lineHeight: 1.5 }}>نسخة تجريبية للعرض — بيانات وهمية</strong>
        ) : (
        <div style={{ display: "grid", gap: 2 }}>
          <strong style={{ fontSize: compact ? "0.82rem" : "0.9rem" }}>
            نسخة تجريبية للعرض فقط — بيانات وهمية، ومش للاستخدام الحقيقي
          </strong>
          <span style={{ fontSize: compact ? "0.75rem" : "0.82rem", lineHeight: 1.7 }}>
            الموقع ده نموذج تجريبي للعرض، وكل البيانات اللي فيه وهمية وبتتمسح مع كل إعادة تشغيل.
            من فضلك متكتبش اسم طالب حقيقي، ولا رقم موبايل حقيقي، ولا درجات حقيقية، ومترفعش ملف واجب حقيقي.
          </span>
        </div>
        )}
      </div>
    </div>
  );
}
