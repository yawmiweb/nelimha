import Link from "next/link";
import {
  Users, Wallet, ClipboardCheck, CheckCircle2, Clock, BookOpen, TrendingUp, UserPlus,
  LifeBuoy, Flag, PlayCircle, AlertTriangle, MapPin, GraduationCap,
} from "lucide-react";
import { PageHead, Empty, Progress } from "@/components/ui";
import { StatTile } from "@/components/StatTile";
import { label, ar } from "@/lib/format";
import { PERIOD_OPTIONS, type IconKey, type StatsPayload } from "@/lib/stats";

const ICONS: Record<IconKey, React.ReactNode> = {
  students: <Users size={17} />,
  users: <UserPlus size={17} />,
  money: <Wallet size={17} />,
  attempts: <ClipboardCheck size={17} />,
  check: <CheckCircle2 size={17} />,
  clock: <Clock size={17} />,
  course: <BookOpen size={17} />,
  trend: <TrendingUp size={17} />,
  ticket: <LifeBuoy size={17} />,
  flag: <Flag size={17} />,
  play: <PlayCircle size={17} />,
  alert: <AlertTriangle size={17} />,
  branch: <MapPin size={17} />,
  teacher: <GraduationCap size={17} />,
};

export function PeriodBar({ base, active }: { base: string; active: string }) {
  return (
    <div className="chips" role="tablist" aria-label="المدة الزمنية">
      {PERIOD_OPTIONS.map((o) => (
        <Link key={o.key} href={`${base}?p=${o.key}`} className={`chip ${active === o.key ? "active" : ""}`} role="tab" aria-selected={active === o.key}>
          {o.label}
        </Link>
      ))}
    </div>
  );
}

function Chart({ series }: { series: StatsPayload["series"][number] }) {
  const max = Math.max(1, ...series.bars.map((b) => b.value));
  const first = series.bars[0]?.label;
  const last = series.bars[series.bars.length - 1]?.label;
  return (
    <section className="card">
      <div className="card-head">
        <h3>{series.title}</h3>
        <span className="pill">{series.total.toLocaleString("ar-EG-u-nu-latn")} {series.unit}</span>
      </div>
      <div className="card-body">
        {series.total === 0 ? (
          <p className="small muted">مفيش {series.title} مسجلة في الفترة دي.</p>
        ) : (
          <>
            <div className="stat-chart" dir="ltr">
              {series.bars.map((b, i) => (
                <span key={i} className={`stat-bar ${b.value === 0 ? "zero" : ""}`} title={`${b.label}: ${ar(String(b.value))}`}>
                  <i style={{ height: `${Math.max(4, Math.round((b.value / max) * 100))}%` }} />
                </span>
              ))}
            </div>
            <div className="row between xs muted" style={{ marginTop: 8 }}>
              <span>{first}</span>
              <span>{last}</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function StatsView({ data, base }: { data: StatsPayload; base: string }) {
  const tableTotal = data.table.rows.length;
  return (
    <div className="page">
      <PageHead
        title={data.title}
        sub={data.sub}
        actions={
          <>
            <PeriodBar base={base} active={data.period} />
          </>
        }
      />
      <p className="xs muted" style={{ marginTop: -6, marginBottom: 16 }}>
        {data.rangeLabel} · {data.note}
      </p>

      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        {data.tiles.map((t) => (
          <StatTile key={t.label} label={t.label} value={t.value} hint={t.hint} href={t.href} icon={ICONS[t.icon]} go="افتح" />
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        {data.series.map((s) => <Chart key={s.title} series={s} />)}
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <h3>{data.table.title}</h3>
          {data.table.action ? <Link href={data.table.action.href} className="small">{data.table.action.label}</Link> : null}
        </div>
        {tableTotal === 0 ? (
          <div className="card-body"><Empty title={data.table.empty} /></div>
        ) : (
          <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>الكورس</th>
                  {data.table.headers.map((h) => <th key={h}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.table.rows.map((r) => (
                  <tr key={r.title}>
                    <td className="strong">{r.href ? <Link href={r.href}>{r.title}</Link> : r.title}</td>
                    {r.cells.map((c, i) => <td key={i} className="mono">{ar(String(c))}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid-2">
        {data.breakdowns.map((b) => {
          const total = b.items.reduce((s, i) => s + i.value, 0);
          return (
            <section className="card" key={b.title}>
              <div className="card-head">
                <h3>{b.title}</h3>
                {b.href ? <Link href={b.href} className="small">افتح</Link> : null}
              </div>
              <div className="card-body stack gap-8">
                {total === 0 ? <p className="small muted">مفيش بيانات.</p> : b.items.map((i) => (
                  <div key={i.label} className="brk-row">
                    <div className="row between">
                      <span className="small">{label(i.label)}</span>
                      <span className="small mono strong">{i.value.toLocaleString("ar-EG-u-nu-latn")}</span>
                    </div>
                    <Progress value={(i.value / total) * 100} accent />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
