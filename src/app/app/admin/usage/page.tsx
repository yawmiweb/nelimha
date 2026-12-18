import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { ar } from "@/lib/format";
import { gbText, poolStats } from "@/lib/storage";
import { allTeachersUsage } from "@/lib/usage";

const SORTS = ["name", "storage", "wa", "otp", "auto"] as const;

function fmt(row: { used: number; limit: number; remaining: number; unit: "bytes" | "count" }) {
  const f = row.unit === "bytes" ? (n: number) => gbText(n) : (n: number) => ar(n);
  return { used: f(row.used), limit: row.limit ? f(row.limit) : "بلا حد", remaining: row.limit ? f(row.remaining) : "—" };
}

export default async function AdminUsage({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const sp = await searchParams;
  const sort = (SORTS.includes((sp.sort ?? "name") as any) ? sp.sort : "name") as (typeof SORTS)[number];
  await requireRoles(["admin"], "/app/admin/usage");
  const pool = poolStats();
  const teachers = allTeachersUsage();

  const key = (rows: any[]) => {
    const pick = (k: string) => rows.find((r) => r.key === k);
    if (sort === "storage") return pick("storage")?.used ?? 0;
    if (sort === "wa") return (pick("wa_marketing")?.used ?? 0) + (pick("wa_service")?.used ?? 0);
    if (sort === "otp") return pick("otp")?.used ?? 0;
    if (sort === "auto") return pick("auto")?.used ?? 0;
    return 0;
  };
  const sorted = [...teachers].sort((a, b) => sort === "name" ? a.full_name.localeCompare(b.full_name) : key(b.rows) - key(a.rows));

  const columns = [
    { k: "storage", label: "المساحة" },
    { k: "wa_marketing", label: "واتساب تسويقية" },
    { k: "wa_service", label: "واتساب خدمية" },
    { k: "otp", label: "أكواد تحقق" },
    { k: "auto", label: "رسايل تلقائية" },
  ];

  return (
    <div className="page">
      <PageHead title="إحصائيات الاستهلاك" sub="كل بند بيتحسب على المدرس: المستخدم، الحد، الباقي، وآخر 30 يوم" />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">رصيد مساحة المنصة</span>
        <div className="form-grid" style={{ marginTop: 10, gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
          <div className="soft-panel"><div className="xs muted">المشترى</div><div className="strong">{gbText(pool.totalBytes)}</div></div>
          <div className="soft-panel"><div className="xs muted">المخصص للمدرسين</div><div className="strong">{gbText(pool.allocated)}</div></div>
          <div className="soft-panel"><div className="xs muted">المستخدم فعليًا</div><div className="strong">{gbText(pool.used)}</div></div>
          <div className="soft-panel"><div className="xs muted">الفاضي</div><div className="strong">{gbText(pool.free)}</div></div>
        </div>
      </div>

      <div className="row gap-8 wrap" style={{ marginBottom: 10 }}>
        <span className="small muted">ترتيب:</span>
        {SORTS.map((s) => (
          <a key={s} href={`/app/admin/usage?sort=${s}`} className={`btn btn-sm ${sort === s ? "btn-primary" : "btn-outline"}`}>
            {s === "name" ? "الاسم" : s === "storage" ? "المساحة" : s === "wa" ? "واتساب" : s === "otp" ? "أكواد التحقق" : "رسايل تلقائية"}
          </a>
        ))}
      </div>

      <div className="stack gap-8">
        {sorted.length === 0 ? <p className="small muted">مفيش مدرسين.</p> : sorted.map((t: any) => (
          <div key={t.id} className="card card-pad">
            <div className="row between wrap gap-8">
              <span className="strong">{t.full_name}</span>
              <span className="xs muted">{t.phone}</span>
            </div>
            <div className="stack gap-4" style={{ marginTop: 8 }}>
              {columns.map((c) => {
                const row = t.rows.find((r: any) => r.key === c.k);
                if (!row) return null;
                const f = fmt(row);
                return (
                  <div key={c.k} className="row between wrap gap-8 xs">
                    <span>{c.label}</span>
                    <span className="muted">المستخدم {f.used} · الحد {f.limit} · الباقي {f.remaining} · آخر 30 يوم {row.unit === "bytes" ? "—" : ar(row.last30)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
