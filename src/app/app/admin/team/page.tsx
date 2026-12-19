import { Alert, PageHead, StatusBadge, pl } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Copyable } from "@/components/Copyable";
import { SuggestPassword } from "@/components/SuggestPassword";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ADMIN_SPECIALTIES, normalizeSpecialties } from "@/lib/specialties";
import { createAdminAccountAction, resetAdminPasswordAction, setAdminStatusAction, updateAdminSpecialtiesAction } from "../actions";

/**
 * حسابات الإدارة: الأدمن الأساسي بيعمل حسابات فرعية باسم دخول أو جيميل
 * وكلمة سر وتخصصات، وكل حساب بيشوف صفحات تخصصه بس.
 * نفس ملف specialties.ts اللي بيغذي الحارس وقايمة المنصة.
 */
export default async function AdminTeamPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string; created?: string }>;
}) {
  const sp = await searchParams;
  const admin = await requireAdminArea("/app/admin/team", ["admin"]);
  const members = all<any>(
    `SELECT m.*, u.full_name, u.email, u.username, u.status AS user_status
       FROM admin_team_members m JOIN users u ON u.id = m.user_id
      ORDER BY m.created_at DESC`
  );
  const created = sp.created ? get<any>(`SELECT id, full_name, username, email, phone FROM users WHERE id = ?`, sp.created) : null;
  const savedText = sp.saved === "password" ? "كلمة السر اتغيرت، وجلسات الحساب القديمة اتقفلت."
    : sp.saved === "update" ? "تخصصات الحساب اتحدثت."
    : sp.saved === "stopped" ? "الحساب اتوقف."
    : sp.saved === "active" ? "الحساب رجع شغال."
    : sp.saved ? "تم الحفظ." : "";

  return (
    <div className="page">
      <PageHead title="حسابات الإدارة" sub="حسابات بصلاحيات محددة، كل حساب بيشوف صفحات تخصصه بس." />
      {savedText ? <div style={{ marginBottom: 14 }}><Alert tone="success">{savedText}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      {created ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">
            <div className="stack gap-6">
              <span className="strong">تم إنشاء الحساب. دي بيانات الدخول اللي تبعتها للعضو:</span>
              <span className="small">الاسم: <span className="strong">{created.full_name}</span></span>
              <span className="small">اسم الدخول: <Copyable value={created.username ?? created.phone ?? created.email} label="اسم الدخول" className="strong" /></span>
              <span className="small">كلمة السر: اللي كتبتها في الفورم.</span>
            </div>
          </Alert>
        </div>
      ) : null}

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3>الحسابات الإدارية</h3>
            <span className="xs muted">{members.length ? pl(members.length, "حساب واحد", "حسابان", "حسابات") : "مفيش حسابات فرعية"}</span>
          </div>
          <div className="card-body stack gap-10">
            {members.length === 0 ? (
              <p className="small muted">مفيش حسابات فرعية. حسابك انت (الأساسي) شايف كل الإدارة.</p>
            ) : members.map((m) => {
              const specs = normalizeSpecialties(m.permissions_json, ADMIN_SPECIALTIES);
              return (
                <div key={m.id} className="soft-panel stack gap-8">
                  <div className="row between wrap gap-8">
                    <span className="stack gap-2">
                      <span className="small strong">{m.full_name}</span>
                      <Copyable value={m.username ?? m.email} label="اسم الدخول" className="small" />
                    </span>
                    <StatusBadge value={m.status === "active" ? "active" : "stopped"} />
                  </div>
                  <div className="row gap-4 wrap">
                    {specs.map((k) => (
                      <span key={k} className="badge badge-brand">{ADMIN_SPECIALTIES.find((s) => s.key === k)?.label ?? k}</span>
                    ))}
                  </div>
                  <div className="row gap-6 wrap" style={{ alignItems: "flex-start" }}>
                    <form action={setAdminStatusAction}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <SubmitButton className={`btn btn-sm ${m.status === "active" ? "btn-danger-soft" : "btn-outline"}`} confirm={m.status === "active" ? "توقف الحساب؟ بيفضل موجود بس مش هيقدر يفتح حاجة." : undefined}>{m.status === "active" ? "إيقاف الحساب" : "رجّعه يشتغل"}</SubmitButton>
                    </form>
                    <details>
                    <summary className="btn btn-outline btn-sm" style={{ display: "inline-flex", listStyle: "none" }}>تعديل التخصصات وكلمة السر</summary>
                    <form action={updateAdminSpecialtiesAction} className="stack gap-8" style={{ marginTop: 8 }}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <div className="row gap-12 wrap">
                        {ADMIN_SPECIALTIES.map((s) => (
                          <label key={s.key} className="row gap-6 small">
                            <input className="checkbox" type="checkbox" name="specialties" value={s.key} defaultChecked={specs.includes(s.key)} />
                            {s.label}
                          </label>
                        ))}
                      </div>
                      <SubmitButton className="btn btn-outline btn-sm">احفظ التخصصات</SubmitButton>
                    </form>
                    <form action={resetAdminPasswordAction} className="row gap-6 wrap" style={{ marginTop: 8, alignItems: "flex-end" }}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <label className="field" style={{ margin: 0 }}>
                        <span className="label">كلمة سر جديدة</span>
                        <input className="input" name="password" type="text" minLength={8} required placeholder="8 أحرف على الأقل" />
                      </label>
                      <SubmitButton className="btn btn-outline btn-sm">غيّرها</SubmitButton>
                    </form>
                    </details>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>حساب إداري جديد</h3>
          <p className="xs muted" style={{ marginTop: 4 }}>اسم دخول أو جيميل وكلمة سر وتخصصات، الحساب بيدخل على طول.</p>
          <form noValidate action={createAdminAccountAction} className="form-grid-1" style={{ marginTop: 10 }}>
            <label className="field"><span className="label">اسم الحساب</span><input className="input" name="fullName" required placeholder="مثال: سارة، متابعة" /></label>
            <label className="field">
              <span className="label">يدخل بإيه؟</span>
              <select className="input" name="kind" defaultValue="username">
                <option value="username">اسم دخول (يوزر)</option>
                <option value="email">جيميل</option>
                <option value="phone">رقم موبايل</option>
              </select>
            </label>
            <label className="field"><span className="label">اسم الدخول أو الجيميل أو رقم الموبايل</span><input className="input mono" name="identifier" required placeholder="sara.ops" /></label>
                          <SuggestPassword />
            <fieldset className="field">
              <span className="label">التخصصات</span>
              <div className="stack gap-6">
                {ADMIN_SPECIALTIES.map((s) => (
                  <label key={s.key} className="row gap-8 small" style={{ alignItems: "flex-start" }}>
                    <input className="checkbox" type="checkbox" name="specialties" value={s.key} style={{ marginTop: 3 }} />
                    <span className="stack gap-2">
                      <span className="strong">{s.label}</span>
                      <span className="xs muted">{s.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <SubmitButton className="btn btn-primary">اعمل الحساب</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}
