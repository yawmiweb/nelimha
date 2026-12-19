import { Alert, Empty, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Copyable } from "@/components/Copyable";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { ar, countN, fmtDate, ofPair } from "@/lib/format";
import { codesFor, usesFor } from "@/lib/center-codes";
import { generateCodesAction, toggleCodeAction } from "./actions";
import { PrintCodes } from "./PrintCodes";

/**
 * أكواد السنتر: المدرس بيولّد كودات بكام كرسي، بيطبعها ويدّيها للطلاب،
 * والطالب بيفعّلها من صفحته. السجل بيقول مين فعّل وأنهي كود وامتى.
 */
export default async function CenterCodesPage({ searchParams }: {
  searchParams: Promise<{ made?: string; saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/codes", ["teacher", "teacher_team"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const codes = codesFor(user.id);
  const uses = Object.fromEntries(codes.map((c) => [c.id, usesFor(c.id)]));

  return (
    <div className="page stack gap-16">
      <PageHead title="أكواد السنتر" sub="ولّد كودات بكام كرسي، اطبعها، والطالب بيفعّلها من حسابه." />
      {sp.made ? <Alert tone="success">اتولّد {countN(Number(sp.made), "code")} — انسخهم أو اطبعهم من تحت.</Alert> : null}
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section className="card card-pad">
        <h3 style={{ fontSize: "1rem" }}>توليد كودات</h3>
        {courses.length === 0 ? <p className="small muted">مفيش كورسات على حسابك لسه.</p> : (
          <form action={generateCodesAction} className="form-grid" style={{ marginTop: 10 }}>
            <label className="field">
              <span className="label">الكورس</span>
              <select className="input" name="courseId" required defaultValue={courses[0].id}>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
            <label className="field"><span className="label">عدد الكودات</span><input className="input" name="count" type="number" min={1} max={100} defaultValue={5} required /></label>
            <label className="field"><span className="label">كراسي لكل كود</span><input className="input" name="seats" type="number" min={1} max={500} defaultValue={1} required /></label>
            <label className="field"><span className="label">صلاحية الكود (أيام)</span><input className="input" name="days" type="number" min={0} max={365} defaultValue={30} /><span className="field-hint">0 = من غير تاريخ انتهاء.</span></label>
            <label className="field"><span className="label">ملاحظة (اختياري)</span><input className="input" name="note" placeholder="مثال: دفعة السبت — سنتر النور" /></label>
            <div><SubmitButton className="btn btn-primary">ولّد الكودات</SubmitButton></div>
          </form>
        )}
      </section>

      <section className="card">
        <div className="card-head"><h3>الكودات</h3><span className="row gap-8" style={{ alignItems: "center" }}><span className="xs muted">{codes.length ? countN(codes.length, "code") : "مفيش"}</span><PrintCodes /></span></div>
        <div className="card-body stack gap-8">
          {codes.length === 0 ? <Empty title="لسه مفيش كودات" hint="أول ما تولّد كودات هتلاقيها هنا مع عدد الكراسي اللي اتاخدت." /> : codes.map((c) => {
            const list = uses[c.id] ?? [];
            return (
              <div key={c.id} className="soft-panel stack gap-6">
                <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
                  <span className="row gap-8" style={{ alignItems: "center" }}>
                    <Copyable value={c.code} label="الكود" className="strong" />
                    <span className={`badge ${Number(c.used) >= Number(c.seats) ? "badge-warn" : "badge-success"}`}>
                      فاضي {ofPair(ar(Number(c.seats) - Number(c.used)), ar(c.seats))}
                    </span>
                  </span>
                  <span className="xs muted">{c.course_title ?? "كورس محذوف"} · {c.expires_at ? `صلاحيته لحد ${fmtDate(c.expires_at)}` : "من غير انتهاء"}</span>
                </div>
                <div className="row between wrap gap-8">
                  <span className="xs muted">{c.note ? c.note : "مفيش ملاحظة"} · اتولّد {fmtDate(c.created_at)}</span>
                  <form action={toggleCodeAction}>
                    <input type="hidden" name="codeId" value={c.id} />
                    <input type="hidden" name="active" value={c.is_active ? "0" : "1"} />
                    <SubmitButton className={`btn btn-sm ${c.is_active ? "btn-danger-soft" : "btn-outline"}`}>{c.is_active ? "وقف الكود" : "رجّعه شغال"}</SubmitButton>
                  </form>
                </div>
                {list.length ? (
                  <details>
                    <summary className="btn btn-outline btn-sm" style={{ display: "inline-flex", listStyle: "none" }}>سجل الاستخدام ({ar(list.length)})</summary>
                    <div className="stack gap-4" style={{ marginTop: 8 }}>
                      {list.map((u) => (
                        <span key={`${u.student_user_id}-${u.used_at}`} className="xs muted">{u.full_name} · {fmtDate(u.used_at)}</span>
                      ))}
                    </div>
                  </details>
                ) : <span className="xs muted">محدش استخدم الكود ده لسه.</span>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
