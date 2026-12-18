import { VerifiedIcon } from "./VerifiedIcon";

/**
 * اسم المدرس + أيقونة التوثيق في مكان واحد. أي شاشة بتعرض اسم مدرس بتستخدم المكوّن ده،
 * فالأيقونة مستحيل تفارق الاسم أو تقع في آخر الكارت.
 */
export function VerifiedName({ name, verified, size = 14, textClass = "", className = "", tone = "brand" }: {
  name: string; verified?: boolean; size?: number; textClass?: string; className?: string; tone?: "brand" | "onDark";
}) {
  return (
    <span className={`vname ${className}`}>
      <span className={`vname-text ${textClass}`}>{name}</span>
      {verified ? <VerifiedIcon size={size} tone={tone} /> : null}
    </span>
  );
}
