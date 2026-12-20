import { iconOf } from "@/lib/icons";
import { ar } from "@/lib/format";
import { pl } from "@/components/ui";

/** متوسط التقييم + عدده بصيغة عربية صحيحة: «★ 5 (تقييم واحد)»، مش «5 · 1» اللي بتتقرا كسر. */
export function ratingCountText(count: number): string {
  return pl(count, "تقييم واحد", "تقييمان", "تقييمات");
}

export function RatingChip({ avg, count, className = "" }: { avg: number; count: number; className?: string }) {
  if (!count) return null;
  return (
    <span className={`rating-chip ${className}`}>
      {(() => { const S = iconOf("star"); return <S size={14} strokeWidth={2} aria-hidden />; })()} {ar(Math.round(avg * 10) / 10)} · {ratingCountText(count)}
    </span>
  );
}
