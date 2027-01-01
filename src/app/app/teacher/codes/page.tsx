import Link from "next/link";
import { Alert, Empty, PageHead, Pct } from "@/components/ui";
import { Ticket, BookOpen } from "@/components/icons";
import { SubmitButton } from "@/components/SubmitButton";
import { Copyable } from "@/components/Copyable";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { ar, countN, fmtDate } from "@/lib/format";
import { codesFor, usesFor } from "@/lib/center-codes";
import { generateCodesAction, toggleCodeAction } from "./actions";
import { PrintCodes } from "./PrintCodes";

/**
 * أكواد السنتر: المدرس بيولّد كودات بكام كرسي، بيطبعها ويدّيها للطلاب،
 * والطالب بيفعّلها من صفحته. السجل بيقول مين فعّل وأنهي كود وامتى.
 *
 * الصفحة بنظام واحد: أرقام فوق، توليد على جنب، وجدول كودات واضح بحالة لكل كود
 * (متاح / مكتمل / موقوف / منتهي) وإجراءين بس: السجل وإيقاف/تشغيل.
 */
type Filter = "all" | "open" | "used" | "off";

function statusOf(c: any): { key: "open" | "used" | "off" | "expired"; label: string; badge: string } {
  const expired = c.expires_at ? new Date(c.expires_at).getTime() <= Date.now() : false;
  if (!Number(c.is_active)) return { key: "off", label: "موقوف", badge: "badge-warn" };
  if (expired) return { key: "expired", label: "منتهي", badge: "badge-warn" };
  if (Number(c.used) >= Number(c.seats)) return { key: "used", label: "مكتمل", badge: "badge" };
  return { key: "open", label: "متاح", badge: "badge-success" };
}

export default async function CenterCodesPage({ searchParams }: {
  searchParams: Promise<{ made?: string; saved?: string; error?: string; show?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/codes", ["teacher", "teacher_team"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const codes = codesFor(user.id);
  const uses = Object.fromEntries(codes.map((c) => [c.id, usesFor(c.id)]));

  const seatsTotal = codes.reduce((n: number, c: any) => n + Number(c.seats ?? 0), 0);
  const seatsUsed = codes.reduce((n: number, c: any) => n + Number(c.used ?? 0), 0);
  const activeCount = codes.filter((c: any) => statusOf(c).key === "open").length;

  const show: Filter = (["all", "open", "used", "off"] as Filter[]).includes(sp.show as Filter) ? (sp.show as Filter) : "all";
  const shown = codes.filter((c: any) => {
    const k = statusOf(c).key;
    if (show === "open") return k === "open";
    if (show === "used") return k === "used" || k === "expired";
    if (show === "off") return k === "off";
    return true;
  });

  const tabs: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "كل الكودات", count: codes.length },
    { key: "open", label: "متاح", count: activeCount },
    { key: "used", label: "مستخدم أو منتهي", count: codes.filter((c: any) => ["used", "expired"].includes(statusOf(c).key)).length },
    { key: "off", label: "موقوف", count: codes.filter((c: any) => statusOf(c).key === "off").length },
  ];

  return (
    <div className="page stack gap-16">
      <PageHead title="أكواد السنتر" sub="ولّد كودات بكام كرسي، اطبعها، والطالب بيفعّلها من حسابه." />
      {sp.made ? <Alert tone="success">اتولّد {countN(Number(sp.made), "code")}، انسخهم أو اطبعهم من تحت.</Alert> : null}
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <div className="row gap-12 wrap kpi-compact">
        <div className="kpi">
          <span className="kpi-label">كل الكودات</span>
          <span className="kpi-value">{ar(codes.length)}</span>
          <span className="xs muted">{countN(courses.length, "course")} على حسابك</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">كراسي متفعلة</span>
          <span className="kpi-value">{ar(seatsUsed)}<span className="muted" style={{ fontSize: ".95rem", fontWeight: 700 }}> / {ar(seatsTotal)}</span></span>
          <span className="xs muted">{seatsTotal ? <><Pct value={Math.round((seatsUsed / seatsTotal) * 100)} /> من الكراسي</> : "لسه مفيش كراسي"}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">كودات لسه متاحة</span>
          <span className="kpi-value">{ar(activeCount)}</span>
          <span className="xs muted">جاهزة تدّيها للطلاب</span>
        </div>
      </div>

      <div className="print-only codes-print-head">
        <span className="strong">أكواد السنتر</span>
        <span className="xs muted">{ar(codes.length)} كود · {countN(courses.length, "course")} على حسابك</span>
      </div>

      <div className="codes-grid">
        <section id="generate" className="card card-pad stack gap-10 no-print">
          <div className="stack gap-2">
            <h3 style={{ fontSize: "1rem" }}>توليد كودات</h3>
            <p className="xs muted">اختار الكورس وعدد الكودات، وكل كود بكام كرسي.</p>
          </div>
          {courses.length === 0 ? <Empty icon={<BookOpen size={22} />} title="مفيش كورسات لسه" hint="اعمل كورس الأول، وبعدها تقدر تعمل أكواد تفعيل له." /> : (
            <form action={generateCodesAction} className="stack gap-10">
              <label className="field">
                <span className="label">الكورس</span>
                <select className="input" name="courseId" required defaultValue={courses[0].id}>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </label>
              <div className="row gap-10 wrap">
                <label className="field" style={{ flex: "1 1 120px" }}><span className="label">عدد الكودات</span><input className="input" name="count" type="number" min={1} max={100} defaultValue={5} required /></label>
                <label className="field" style={{ flex: "1 1 120px" }}><span className="label">كراسي لكل كود</span><input className="input" name="seats" type="number" min={1} max={500} defaultValue={1} required /></label>
              </div>
              <label className="field"><span className="label">صلاحية الكود (أيام)</span><input className="input" name="days" type="number" min={0} max={365} defaultValue={30} /><span className="field-hint">0 = من غير تاريخ انتهاء.</span></label>
              <label className="field"><span className="label">ملاحظة (اختياري)</span><input className="input" name="note" placeholder="مثال: دفعة السبت، سنتر النور" /></label>
              <SubmitButton className="btn btn-primary">ولّد الكودات</SubmitButton>
            </form>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h3>الكودات</h3>
            <PrintCodes />
          </div>
          <div className="codes-tabs">
            {tabs.map((t) => (
              <Link key={t.key} href={`/app/teacher/codes${t.key === "all" ? "" : `?show=${t.key}`}`} className={`codes-tab${show === t.key ? " is-on" : ""}`}>
                {t.label}{t.count ? ` (${ar(t.count)})` : ""}
              </Link>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="card-body">
              <Empty
                title="مفيش كودات هنا"
                hint={show === "all" ? "أول ما تولّد كودات هتلاقيها هنا مع عدد الكراسي اللي اتاخدت." : "مفيش كودات في الحالة دي."}
                icon={<Ticket size={18} />}
                action={show === "all"
                  ? <a href="#generate" className="btn btn-primary btn-sm">ولّد كودات</a>
                  : <Link href="/app/teacher/codes?show=all" className="btn btn-outline btn-sm">شوف كل الكودات</Link>}
              />
            </div>
          ) : (
            <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
              <table className="table codes-table">
                <thead>
                  <tr>
                    <th>الكود</th>
                    <th>الكورس</th>
                    <th>الكراسي</th>
                    <th>الحالة</th>
                    <th>الانتهاء</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c: any) => {
                    const st = statusOf(c);
                    const list = uses[c.id] ?? [];
                    const seats = Number(c.seats ?? 0);
                    const used = Number(c.used ?? 0);
                    const fill = seats ? Math.min(100, Math.round((used / seats) * 100)) : 0;
                    return (
                      <tr key={c.id}>
                        <td>
                          <Copyable value={c.code} label="الكود" className="strong mono" />
                          {c.note ? <div className="xs muted">{c.note}</div> : null}
                        </td>
                        <td className="small">{c.course_title ?? "كورس محذوف"}</td>
                        <td>
                          <div className="codes-seats">
                            <span className="small strong">{ar(used)} من {ar(seats)}</span>
                            <span className="codes-bar" aria-hidden><i style={{ width: `${fill}%` }} /></span>
                          </div>
                        </td>
                        <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                        <td className="xs muted">{c.expires_at ? fmtDate(c.expires_at) : "من غير انتهاء"}</td>
                        <td>
                          <div className="row gap-6 wrap" style={{ justifyContent: "flex-end" }}>
                            {list.length ? (
                              <details className="codes-log">
                                <summary className="btn btn-outline btn-sm">السجل ({ar(list.length)})</summary>
                                <div className="codes-log-list stack gap-4">
                                  {list.map((u: any) => (
                                    <span key={`${u.student_user_id}-${u.used_at}`} className="xs muted">{u.full_name} · {fmtDate(u.used_at)}</span>
                                  ))}
                                </div>
                              </details>
                            ) : null}
                            <form action={toggleCodeAction}>
                              <input type="hidden" name="codeId" value={c.id} />
                              <input type="hidden" name="active" value={c.is_active ? "0" : "1"} />
                              <SubmitButton className={`btn btn-sm ${c.is_active ? "btn-danger-soft" : "btn-outline"}`}>{c.is_active ? "وقف" : "شغّل"}</SubmitButton>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
