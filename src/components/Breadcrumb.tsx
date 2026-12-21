import Link from "next/link";
import { ChevronLeft, ArrowRight } from "@/components/icons";
import { tidyAr } from "@/lib/format";

/** مسار تنقل في الصفحات المتداخلة: كورساتي ← الكورس ← المحاضرة. */
export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  if (!items.length) return null;
  const last = items[items.length - 1];
  const parent = items.length > 1 ? items[items.length - 2] : null;
  return (
    <nav aria-label="مسار التنقل" className="crumbs" style={{ marginBottom: 10 }}>
      <span className="crumbs-wide row gap-6 wrap xs muted">
        {items.map((it, i) => (
          <span key={`${it.label}-${i}`} className="row gap-6">
            {it.href ? <Link href={it.href} className="link-quiet">{tidyAr(it.label)}</Link> : <span>{tidyAr(it.label)}</span>}
            {i < items.length - 1 ? <ChevronLeft size={13} style={{ opacity: .5 }} /> : null}
          </span>
        ))}
      </span>
      <span className="crumbs-compact">
        {parent?.href ? (
          <Link href={parent.href} className="crumbs-back">
            <ArrowRight size={13} aria-hidden />
            <span>{tidyAr(last.label)}</span>
          </Link>
        ) : (
          <span className="crumbs-back"><span>{tidyAr(last.label)}</span></span>
        )}
      </span>
    </nav>
  );
}
