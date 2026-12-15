import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { addBranchAction } from "../actions";

export default async function AcademyBranches({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["academy"], "/app/academy/branches");
  const branches = all<any>(`SELECT * FROM academy_branches WHERE academy_user_id = ?`, user.id);
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead title="الفروع" sub="فروع الأكاديمية وبيانات التواصل" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تمت إضافة الفرع.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <form action={addBranchAction} className="form-grid">
          <label className="field"><span className="label">اسم الفرع</span><input className="input" name="name" required /></label>
          <label className="field"><span className="label">العنوان</span><input className="input" name="address" /></label>
          <label className="field"><span className="label">الهاتف</span><input className="input mono" name="phone" /></label>
          <div className="field" style={{ justifyContent: "end" }}><SubmitButton className="btn btn-primary">إضافة فرع</SubmitButton></div>
        </form>
      </div>
      <div className="stack gap-8">
        {branches.map((b) => (
          <div key={b.id} className="card card-pad">
            <div className="small strong">{b.name}</div>
            <div className="xs muted">{b.address} · {b.phone}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
