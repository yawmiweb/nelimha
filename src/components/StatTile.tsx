import Link from "next/link";

export function StatTile({
  href, label, value, icon, hint, go = "افتح", trend,
}: { href?: string; label: string; value: React.ReactNode; icon: React.ReactNode; hint?: string; go?: string; trend?: { dir: "up" | "down" | "flat"; text: string } }) {
  const inner = (
    <>
      <div className="st-top">
        <span className="st-ico">{icon}</span>
      </div>
      <div className="st-val">{value}</div>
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
