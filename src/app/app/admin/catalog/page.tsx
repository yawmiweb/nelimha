import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { branches, grades, subjects, systems } from "@/lib/catalog";
import { addSubjectAction } from "../actions";
import { StyledSelect } from "@/components/StyledSelect";
import { ar, plainGrade } from "@/lib/format";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/catalog");
  const sys = systems();
  const grd = grades();
  const brn = branches();
  const subs = subjects();
  const years = all<any>(`SELECT y.*, s.name_ar AS system_name FROM academic_years y JOIN education_systems s ON s.id = y.system_id ORDER BY s.sort`);
  return (
    <div className="page">
      <PageHead title="الكتالوج التعليمي" sub="الأنظمة والدفعات والصفوف والمسارات والمواد — من قاعدة البيانات لا من الكود" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>الأنظمة والدفعات</h3></div>
          <div className="card-body stack gap-12">
            {sys.map((s) => (
              <div key={s.id} className="soft-panel stack gap-4">
                <div className="row between"><span className="small strong">{s.name_ar}</span><span className="xs muted mono">{s.key}</span></div>
                <div className="xs muted">العام الدراسي: {years.filter((y) => y.system_id === s.id).map((y) => ar(y.label)).join("، ")}</div>
                <div className="xs muted">الصفوف: {grd.filter((g) => g.system_id === s.id).map((g) => g.name_ar).join(" · ")}</div>
                <div className="stack gap-6">
                  <span className="xs muted">المواد ({ar(subs.filter((x) => x.system_id === s.id).length)})</span>
                  <div className="chips" style={{ flexWrap: "wrap", rowGap: 6 }}>
                    {subs.filter((x) => x.system_id === s.id).map((x) => (
                      <span key={x.id} className="chip">{x.name_ar}</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        <div className="stack gap-16">
          <section className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>إضافة مادة</h3>
            <form action={addSubjectAction} className="form-grid-1" style={{ marginTop: 8 }}>
              <label className="field"><span className="label">النظام</span>
                <StyledSelect className="select" name="systemId" required>{sys.map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}</StyledSelect>
              </label>
              <label className="field"><span className="label">اسم المادة</span><input className="input" name="name" required /></label>
              <SubmitButton className="btn btn-primary btn-sm">إضافة</SubmitButton>
            </form>
          </section>
          <section className="card">
            <div className="card-head"><h3>المسارات والشعب</h3></div>
            <div className="card-body stack gap-4">
              {brn.map((b) => (
                <div key={b.id} className="row between small">
                  <span>{b.system_name} — {plainGrade(b.grade_name)}</span>
                  <span className="badge">{b.name_ar}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
