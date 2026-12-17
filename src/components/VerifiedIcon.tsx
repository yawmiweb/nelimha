import { BadgeCheck } from "lucide-react";

/** أيقونة التوثيق بدل الكلمة: بتظهر جنب اسم المدرس في كل مكان. */
export function VerifiedIcon({ size = 15 }: { size?: number }) {
  return (
    <span className="verified-ico" title="مدرس موثّق" aria-label="مدرس موثّق">
      <BadgeCheck size={size} />
    </span>
  );
}
