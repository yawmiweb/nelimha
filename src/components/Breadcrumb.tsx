import Link from "next/link";
import { ChevronLeft } from "@/components/icons";

/** مسار تنقل في الصفحات المتداخلة: كورساتي ← الكورس ← المحاضرة. */
export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="مسار التنقل" className="row gap-6 wrap xs muted" style={{ marginBottom: 10 }}>
      {items.map((it, i) => (
        <span key={`${it.label}-${i}`} className="row gap-6">
          {it.href ? <Link href={it.href} className="link-quiet">{it.label}</Link> : <span>{it.label}</span>}
          {i < items.length - 1 ? <ChevronLeft size={13} style={{ opacity: .5 }} /> : null}
        </span>
      ))}
    </nav>
  );
}
