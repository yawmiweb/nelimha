import { BadgeCheck } from "@/components/icons";

/** أيقونة التوثيق بدل الكلمة: بتظهر جنب اسم المدرس في كل مكان. */
export function VerifiedIcon({ size = 15, tone = "brand" }: { size?: number; tone?: "brand" | "onDark" }) {
  // على خلفية غامقة (هيرو المدرس) الأيقونة بلون الهوية بتختفي، فبنعكسها:
  // دايرة بيضا والعلامة بلون الهوية، تفضل واضحة على أي خلفية.
  return (
    <span className={`verified-ico ${tone === "onDark" ? "verified-ico-dark" : ""}`} title="مدرس موثّق" aria-label="مدرس موثّق">
      <BadgeCheck size={size} />
    </span>
  );
}
