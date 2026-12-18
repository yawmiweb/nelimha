import { VerifiedIcon } from "./VerifiedIcon";

/**
 * اسم المدرس + أيقونة التوثيق في مكان واحد. أي شاشة بتعرض اسم مدرس بتستخدم المكوّن ده،
 * فالأيقونة مستحيل تفارق الاسم أو تقع في آخر الكارت.
 */
export function VerifiedName({ name, verified, size = 14, textClass = "", className = "" }: {
  name: string; verified?: boolean; size?: number; textClass?: string; className?: string;
}) {
  return (
    <span className={`vname ${className}`}>
      <span className={`vname-text ${textClass}`}>{name}</span>
      {verified ? <VerifiedIcon size={size} /> : null}
    </span>
  );
}
