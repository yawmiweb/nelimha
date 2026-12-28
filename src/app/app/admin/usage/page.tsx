import { Users } from "@/components/icons";
import { PageHead, Empty } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { ar } from "@/lib/format";
import { gbText, poolStats } from "@/lib/storage";
import { allTeachersUsage } from "@/lib/usage";
import { listKeywordRows } from "@/lib/search-visibility";

const SORTS = ["name", "storage", "wa", "otp", "auto"] as const;

function fmt(row: { used: number; limit: number; remaining: number; unit: "bytes" | "count" }) {
  const f = row.unit === "bytes" ? (n: number) => gbText(n) : (n: number) => ar(n);
  return { used: f(row.used), limit: row.limit ? f(row.limit) : "بلا حد", remaining: row.limit ? f(row.remaining) : "غير محدد" };
}

export default async function AdminUsage({ searchParams }: { searchParams: Promise<{ sort?: string; q?: string }> }) {
  const sp = await searchParams;
  const sort = (SORTS.includes((sp.sort ?? "name") as any) ? sp.sort : "name") as (typeof SORTS)[number];
  await requireAdminArea("/app/admin/usage", ["admin"]);
  const pool = poolStats();
  const q = (sp.q ?? "").trim();
  const subs = listKeywordRows().filter((r) => r.status === "active");
  const needle = q.toLowerCase();
  const teachers = allTeachersUsage().filter((t: any) =>
    !needle || String(t.full_name).toLowerCase().includes(needle) || String(t.phone).includes(needle) || String(t.id).toLowerCase().includes(needle));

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
    { k: "auto", label: "رسائل تلقائية" },
  ];

  return (
    <div className="page">
      <PageHead title="استهلاك المساحة" sub="كل بند بيتحسب على المدرس: المستهلك، الحد الأقصى، المتاح، وآخر 30 يوم" />

      <form className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row gap-8 wrap search-card" style={{ alignItems: "flex-end" }}>
          <label className="field" style={{ flex: 1, minWidth: 220 }}><span className="label">ابحث بالاسم أو رقم الموبايل أو الكود</span>
            <input className="input" name="q" defaultValue={q} placeholder="اسم المدرس أو رقم الموبايل أو كود الحساب" />
          </label>
          <button className="btn btn-primary" type="submit">بحث</button>
          {q ? <span className="xs muted">امسح الخانة وابحث تاني عشان ترجع للكل</span> : null}
        </div>
        {q ? <p className="xs muted" style={{ marginTop: 8 }}>نتيجة البحث: {ar(teachers.length)} مدرس</p> : null}
      </form>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">مشتركو أولوية الظهور في البحث</span>
          <span className="badge badge-brand">{ar(subs.length)} مدرس</span>
        </div>
        {subs.length === 0 ? <p className="small muted" style={{ marginTop: 6 }}>مفيش مشتركين مفعّلين.</p> : (
          <div className="stack gap-6" style={{ marginTop: 8 }}>
            {subs.map((r) => (
              <div key={r.teacher_user_id} className="row between wrap gap-8 soft-panel" style={{ padding: "8px 12px" }}>
                <span className="small strong">{r.full_name}</span>
                <span className="xs muted" dir="ltr">{r.username}</span>
                <span className="xs muted">{r.keywords}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">رصيد مساحة المنصة</span>
        <div className="form-grid" style={{ marginTop: 10, gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
          <div className="soft-panel"><div className="xs muted">المشترى</div><div className="strong">{gbText(pool.totalBytes)}</div></div>
          <div className="soft-panel"><div className="xs muted">المخصص للمدرسين</div><div className="strong">{gbText(pool.allocated)}</div></div>
          <div className="soft-panel"><div className="xs muted">المستهلك فعليًا</div><div className="strong">{gbText(pool.used)}</div></div>
          <div className="soft-panel"><div className="xs muted">الفاضي</div><div className="strong">{gbText(pool.free)}</div></div>
        </div>
      </div>

      <div className="row gap-8 wrap" style={{ marginBottom: 10 }}>
        <span className="small muted">ترتيب:</span>
        {SORTS.map((s) => (
          <a key={s} href={`/app/admin/usage?sort=${s}`} className={`btn btn-sm ${sort === s ? "btn-primary" : "btn-outline"}`}>
            {s === "name" ? "الاسم" : s === "storage" ? "المساحة" : s === "wa" ? "واتساب" : s === "otp" ? "أكواد التحقق" : "رسائل تلقائية"}
          </a>
        ))}
      </div>

      <div className="stack gap-8">
        {sorted.length === 0 ? <Empty icon={<Users size={22} />} title="مفيش مدرسين لسه" hint="أول ما مدرس يرفع ملف، استهلاكه هيظهر هنا." /> : sorted.map((t: any) => (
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
                    <span className="muted">المستهلك {f.used} · الحد الأقصى {f.limit} · المتاح {f.remaining} · آخر 30 يوم {row.unit === "bytes" ? "غير محدد" : ar(row.last30)}</span>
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
