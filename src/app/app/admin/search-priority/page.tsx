import { Alert, PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { listKeywordRows } from "@/lib/search-visibility";
import { searchPriorityAction } from "./actions";

export default async function AdminSearchPriority({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/search-priority");
  const rows = listKeywordRows();

  return (
    <div className="page">
      <PageHead title="أولوية الظهور في البحث" sub="اسم مستخدم إنجليزي وكلمات بحث عربي — المدرس يطلب والإدارة تعتمد، والميزة داخل المنصة" />
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="stack gap-8">
        {rows.length === 0 ? <p className="small muted">مفيش مدرسين.</p> : rows.map((r) => (
          <form key={r.teacher_user_id} action={searchPriorityAction} className="card card-pad stack gap-8">
            <input type="hidden" name="teacherId" value={r.teacher_user_id} />
            <div className="row between wrap gap-8">
              <span className="strong">{r.full_name}</span>
              <span className="badge">{r.status === "active" ? "مفعّل" : r.status === "pending" ? "طلب مستني" : r.status === "rejected" ? "مرفوض" : "مش مشترك"}</span>
            </div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
              <label className="field"><span className="label">اسم المستخدم (إنجليزي)</span>
                <input className="input" name="username" defaultValue={r.username ?? ""} dir="ltr" placeholder="ahmed-math" />
              </label>
              <label className="field"><span className="label">كلمات البحث (عربي، مفصولة بفاصلة)</span>
                <input className="input" name="keywords" defaultValue={r.keywords ?? ""} placeholder="محمود الشريف، تفاضل" />
              </label>
              <label className="field"><span className="label">ملاحظة</span>
                <input className="input" name="note" defaultValue={r.note ?? ""} />
              </label>
            </div>
            <div className="row gap-8">
              <button className="btn btn-primary" type="submit" name="decision" value="active">اعتماد وتفعيل</button>
              <button className="btn btn-ghost" type="submit" name="decision" value="rejected">رفض</button>
            </div>
          </form>
        ))}
      </div>
    </div>
  );
}
