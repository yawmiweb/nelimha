import Link from "next/link";
import type { ReactNode } from "react";
import { moneyText, ar, num, badgeClass, label, fmtDateTime } from "@/lib/format";
import { Inbox } from "@/components/icons";

export function StatusBadge({ value, text }: { value?: string | null; text?: string }) {
  return <span className={`badge ${badgeClass(value)}`}>{text ?? label(value)}</span>;
}

export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone ? `badge-${tone}` : ""}`}>{children}</span>;
}

export function KPI({ label: l, value, hint, icon }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode }) {
  return (
    <div className="kpi">
      <div className="row between">
        <span className="kpi-label">{l}</span>
        {icon ? <span className="kpi-icon">{icon}</span> : null}
      </div>
      <span className="kpi-value">{value}</span>
      {hint ? <span className="xs muted">{hint}</span> : null}
    </div>
  );
}

export function Empty({ title, hint, icon, action }: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon ?? <Inbox size={20} />}</div>
      <p className="strong">{title}</p>
      {hint ? <p className="small muted" style={{ marginTop: 4 }}>{hint}</p> : null}
      {action ? <div style={{ marginTop: 12 }}>{action}</div> : null}
    </div>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "success" | "warn" | "danger"; children: ReactNode }) {
  return <div className={`alert alert-${tone}`}>{children}</div>;
}

const HONORIFIC = /^(أ|د|م|أ\.|د\.|م\.|dr|eng)$/i;
export function initialsOf(name: string) {
  const words = String(name ?? "").trim().split(/\s+/).filter((w) => w && !HONORIFIC.test(w.replace(/[.،]/g, "")));
  // «ال» التعريف بتتشال من أول الكلمة عشان الحرف يبان حرف اسم مش حرف جر
  const core = (w: string) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w);
  return (words.length ? words : String(name ?? "").trim().split(/\s+/)).slice(0, 2).map((w) => core(w)[0] ?? "").join("");
}

export function Avatar({ name, size }: { name: string; size?: "lg" }) {
  const initials = initialsOf(name);
  return <span className={`avatar ${size === "lg" ? "avatar-lg" : ""}`}>{initials}</span>;
}

/** عدّاد عربي موحّد: pl(3, "محاضرة واحدة", "محاضرتان", "محاضرات") -> «3 محاضرات»، والصفر -> «مفيش محاضرات». */
export function pl(n: number, one: string, two?: string, few?: string): string {
  if (n === 0) return `مفيش ${few ?? one}`;
  if (n === 1) return one;
  if (n === 2 && two) return two;
  return `${ar(n)} ${few ?? one}`;
}

/**
 * نسبة مئوية بشكل واحد في المنصة كلها: الرقم ثم العلامة على يمينه.
 * الاتجاه مقفول LTR ومعزول، فالشكل ما بيتقلبش حسب سياق النص العربي.
 */
export function Pct({ value, className }: { value: number; className?: string }) {
  return <span dir="ltr" className={className} style={{ unicodeBidi: "isolate" }}>{num(Math.round(value))}%</span>;
}

export function Progress({ value, accent }: { value: number; accent?: boolean }) {
  return (
    <div className={`progress ${accent ? "accent" : ""}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function PageHead({ title, sub, actions, className }: { title: string; sub?: string; actions?: ReactNode; className?: string }) {
  return (
    <div className={className ? `page-head ${className}` : "page-head"}>
      <div>
        <h1 className="page-title">{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="row gap-8 wrap">{actions}</div> : null}
    </div>
  );
}

export function Tabs({ items, active }: { items: { href: string; label: string }[]; active: string }) {
  return (
    <div className="tabs" style={{ marginBottom: 16 }}>
      {items.map((it) => (
        <Link key={it.href} href={it.href} className={`tab ${active === it.href ? "active" : ""}`}>{it.label}</Link>
      ))}
    </div>
  );
}

/** كل سعر بيمر من هنا: عزل اتجاه واحد، الرقم الأول والعملة بعده. */
/** تاريخ أو وقت بيتعرض كوحدة واحدة: مايتقسمش في نصه على الموبايل («01:53» / «ص»). */
export function DateText({ value, className = "" }: { value?: string | null; className?: string }) {
  return <span className={className ? `${className} nowrap` : "nowrap"}>{fmtDateTime(value)}</span>;
}

/** المصدر الوحيد لعرض أي مبلغ: فاصل ألوف واحد، والسالب شمال الرقم، واتجاه معزول. */
export function Price({ cents, strike, className = "" }: { cents: number; strike?: boolean; className?: string }) {
  return (
    // السعر بيتقري «150 ج.م»: الرقم على اليمين والعملة على شماله. عزل RTL بيعمل ده
    // في أي سياق، وده نفس اللي `money()` بتعمله في النصوص.
    <span dir="rtl" className={`price ${strike ? "price-strike" : ""} ${className}`.trim()} style={{ unicodeBidi: "isolate" }}>
      {moneyText(cents / 100)}
    </span>
  );
}

export function Money({ cents, free }: { cents: number; free?: boolean }) {
  if (free || cents === 0) return <span className="badge badge-success">مجاني</span>;
  return <span className="strong"><Price cents={cents} /></span>;
}

export function SectionCard({ title, action, children, pad }: { title?: string; action?: ReactNode; children: ReactNode; pad?: boolean }) {
  return (
    <section className="card">
      {title ? (
        <div className="card-head">
          <h3>{title}</h3>
          {action}
        </div>
      ) : null}
      <div className={pad ? "card-body" : ""}>{children}</div>
    </section>
  );
}
