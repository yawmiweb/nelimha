import { Alert, PageHead, StatusBadge, pl } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { addTeamMemberAction } from "../actions";

const PERMS: [string, string][] = [
  ["content", "المحتوى والكورسات"], ["exams", "الواجبات والامتحانات"], ["grading", "التصحيح"],
  ["students", "الطلاب"], ["payments", "الاشتراكات"], ["support", "الدعم"], ["community", "المجتمع"],
];

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher"], "/app/teacher/team");
  const members = all<any>(
    `SELECT tm.*, u.full_name, u.phone FROM teacher_team_members tm JOIN users u ON u.id = tm.user_id WHERE tm.teacher_user_id = ?`, user.id
  );
  return (
    <div className="page">
      <PageHead title="الفريق والصلاحيات" sub="كل عضو يرى فقط ما تمنحه له" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>أعضاء الفريق</h3><span className="xs muted">{pl(members.length, "عضو واحد", "عضوان", "أعضاء")}</span></div>
          <div className="card-body stack gap-8">
            {members.length === 0 ? <p className="small muted">لا أعضاء. أضف مصححًا أو مسؤول محتوى.</p> : members.map((m) => {
              let perms: string[] = [];
              try { perms = JSON.parse(m.permissions_json); } catch { perms = []; }
              return (
                <div key={m.id} className="soft-panel stack gap-4">
                  <div className="row between"><span className="small strong">{m.full_name}</span><StatusBadge value={m.status} /></div>
                  <div className="xs muted">{m.role_title} · <span className="mono">{m.phone}</span></div>
                  <div className="row gap-4 wrap">{perms.map((p) => <span key={p} className="badge badge-brand">{PERMS.find((x) => x[0] === p)?.[1] ?? p}</span>)}</div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>إضافة عضو</h3>
          <p className="xs muted" style={{ marginTop: 4 }}>العضو لازم يكون له حساب في نِلِمّها بنفس الرقم.</p>
          <form noValidate action={addTeamMemberAction} className="form-grid-1" style={{ marginTop: 10 }}>
            <label className="field"><span className="label">رقم هاتف العضو</span><input className="input mono" name="phone" required placeholder="رقم الموبايل" /></label>
            <label className="field"><span className="label">الدور</span><input className="input" name="roleTitle" placeholder="مثال: مصحح" /></label>
            <fieldset className="field">
              <span className="label">الصلاحيات</span>
              <div className="row gap-12 wrap">
                {PERMS.map(([k, l]) => (
                  <label key={k} className="row gap-6 small"><input className="checkbox" type="checkbox" name="perms" value={k} defaultChecked={k === "grading"} />{l}</label>
                ))}
              </div>
            </fieldset>
            <SubmitButton className="btn btn-primary">إضافة العضو</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}
