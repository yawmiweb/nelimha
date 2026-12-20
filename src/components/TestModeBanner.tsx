import { TriangleAlert } from "@/components/icons";
import { DEMO_BANNER_ENABLED } from "@/lib/flags";

/**
 * شريط تحذير ظاهر في الموقع العام وصفحة الدخول: ده نموذج تجريبي عام
 * ببيانات وهمية، وممنوع إدخال أي بيانات حقيقية فيه.
 */
export function TestModeBanner({ compact = false, slim = false }: { compact?: boolean; slim?: boolean }) {
  // مفتاح واحد بيطفي الشريط من الموقع كله وقت الإطلاق.
  if (!DEMO_BANNER_ENABLED) return null;
  return (
    <div
      role="alert"
      style={{
        background: "var(--warn-soft)",
        borderBottom: "2px solid var(--warn-line)",
        color: "var(--warn-ink)",
      }}
    >
      <div
        className="container"
        style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: compact ? "8px 14px" : "10px 14px" }}
      >
        <TriangleAlert size={compact ? 17 : 20} style={{ flex: "0 0 auto", marginTop: 2 }} />
        {slim ? (
          <strong style={{ fontSize: "0.78rem", lineHeight: 1.5 }}>نسخة تجريبية للعرض، بيانات وهمية، محفوظة على قاعدة بيانات خارجية ومش بتتمسح بإعادة التشغيل</strong>
        ) : (
        <div style={{ display: "grid", gap: 2 }}>
          <strong style={{ fontSize: compact ? "0.82rem" : "0.9rem" }}>
            نسخة تجريبية للعرض فقط، بيانات وهمية، ومش للاستخدام الحقيقي
          </strong>
          <span style={{ fontSize: compact ? "0.75rem" : "0.82rem", lineHeight: 1.7 }}>
            الموقع ده نموذج تجريبي للعرض، وكل الحسابات والبيانات اللي فيه وهمية ومتولدة للعرض.
            مفيش تصفير تلقائي: البيانات محفوظة على قاعدة بيانات خارجية، وبتفضل موجودة بعد إعادة تشغيل الموقع وبعد التحديثات، لحد ما نمسحها بإيدينا قبل الإطلاق.
            ومتكتبش بيانات حقيقية: أي اسم أو رقم موبايل أو درجات أو ملف حقيقي بيتحفظ زي أي بيانات تانية ومش بيتمسح لوحده.
          </span>
        </div>
        )}
      </div>
    </div>
  );
}
