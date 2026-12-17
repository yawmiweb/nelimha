import Link from "next/link";
import { STATUS_GROUPS, STATUS_UPDATED_AT, type StatusKey } from "@/lib/status";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "حالة المنصة | نِلِمّها" };

const LABEL: Record<StatusKey, string> = { done: "خلص", doing: "شغّال عليه", todo: "لسه", cancelled: "مش جزء من المنصة" };
const TONE: Record<StatusKey, string> = { done: "badge-success", doing: "badge-warn", todo: "badge", cancelled: "badge" };

/**
 * صفحة حالة مفتوحة لأي حد من غير تسجيل دخول: المالك يفتحها من الموبايل
 * ويعرف إيه خلص وإيه اللي شغّال عليه وإيه اللي لسه. مفيش أسماء ملفات
 * ولا أرقام داخلية ولا كلام تقني.
 */
export default function StatusPage() {
  const total = STATUS_GROUPS.reduce((n, g) => n + g.items.length, 0);
  const done = STATUS_GROUPS.reduce((n, g) => n + g.items.filter((i) => i.state === "done").length, 0);
  return (
    <div className="page" style={{ maxWidth: 860, margin: "0 auto", padding: "28px 18px 60px" }}>
      <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
        <h1 style={{ fontSize: "1.5rem", margin: 0 }}>حالة المنصة</h1>
        <Link href="/" className="btn btn-outline btn-sm">الرئيسية</Link>
      </div>
      <p className="small muted" style={{ marginTop: 6 }}>
        آخر تحديث: {fmtDateTime(STATUS_UPDATED_AT)} — خلص {done} من {total}.
      </p>
      <div className="row gap-6 wrap" style={{ marginTop: 10 }}>
        <span className="badge badge-success">خلص</span>
        <span className="badge badge-warn">شغّال عليه</span>
        <span className="badge">لسه</span>
        <span className="badge">مش جزء من المنصة</span>
      </div>

      <div className="stack gap-12" style={{ marginTop: 22 }}>
        {STATUS_GROUPS.map((g) => (
          <section key={g.title} className="card card-pad">
            <h2 style={{ fontSize: "1.05rem", margin: "0 0 10px" }}>{g.title}</h2>
            <div className="stack gap-8">
              {g.items.map((i) => (
                <div key={i.title} className="row between wrap gap-8" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
                  <span className="small">
                    {i.title}
                    {i.note ? <span className="xs muted" style={{ display: "block", marginTop: 2 }}>{i.note}</span> : null}
                  </span>
                  <span className={`badge ${TONE[i.state]}`}>{LABEL[i.state]}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="xs muted" style={{ marginTop: 18 }}>
        الصفحة دي بتتحدّث مع كل حاجة بتخلص، ولو حاجة نصّها خلص بتتكتب «شغّال عليه».
      </p>
    </div>
  );
}
