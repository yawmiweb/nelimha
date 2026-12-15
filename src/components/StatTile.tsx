import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function StatTile({
  href, label, value, icon, hint, go = "افتح",
}: { href: string; label: string; value: React.ReactNode; icon: React.ReactNode; hint?: string; go?: string }) {
  return (
    <Link href={href} className="stat-tile">
      <div className="st-top">
        <span className="st-ico">{icon}</span>
        <span className="st-go">{go} <ArrowLeft size={12} /></span>
      </div>
      <div className="st-val">{value}</div>
      <div className="st-label">{label}</div>
      {hint ? <div className="xs muted" style={{ marginTop: 4 }}>{hint}</div> : null}
    </Link>
  );
}
