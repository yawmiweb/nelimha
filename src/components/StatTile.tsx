import Link from "next/link";
import { ar } from "@/lib/format";

export function StatTile({
  href, label, value, icon, hint, trend, compact = false,
}: { href?: string; label: string; value: React.ReactNode; icon: React.ReactNode; hint?: string; go?: string; compact?: boolean; trend?: { dir: "up" | "down" | "flat"; text: string } }) {
  const shown = typeof value === "number"
    ? ar(value)
    : typeof value === "string" && /^[0-9][0-9,.\s%]*$/.test(value) ? ar(value) : value;
  if (compact) {
    const row = (
      <div className="st-row">
        <span className="st-ico">{icon}</span>
        <span className="st-val">{shown}</span>
        <span className="st-label">{label}</span>
      </div>
    );
    return href
      ? <Link href={href} className="stat-tile compact">{row}</Link>
      : <div className="stat-tile compact static">{row}</div>;
  }
  const inner = (
    <>
      <div className="st-top">
        <span className="st-ico">{icon}</span>
      </div>
      <div className="st-val">{shown}</div>
      {trend ? (
        <div className="st-trend-row">
          <span className={`st-trend ${trend.dir}`}>
            {trend.dir === "up" ? "▲" : trend.dir === "down" ? "▼" : "•"} {trend.text}
          </span>
        </div>
      ) : null}
      <div className="st-label">{label}</div>
      {hint ? <div className="xs muted" style={{ marginTop: 4 }}>{hint}</div> : null}
    </>
  );
  if (!href) return <div className="stat-tile static">{inner}</div>;
  return <Link href={href} className="stat-tile">{inner}</Link>;
}
