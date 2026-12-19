import { Alert, PageHead, StatusBadge, pl } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Copyable } from "@/components/Copyable";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ar } from "@/lib/format";
import { TEAM_SPECIALTIES, normalizeSpecialties } from "@/lib/specialties";
import {
  createTeamAccountAction, resetTeamPasswordAction, setTeamMemberStatusAction, updateTeamSpecialtiesAction,
} from "../actions";

/**
 * الفريق والصلاحيات: المدرس بيعمل حساب العضو بنفسه (يوزر أو جيميل + كلمة سر)
 * وبيديله تخصصاته. القايمة جاية من specialties.ts، وهي نفسها اللي الحارس
 * بيمشي عليها — فالفورم والحارس ما يختلفوش أبدًا.
 */
export default async function TeamPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string; created?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/team", ["teacher"]);
  const members = all<any>(
    `SELECT tm.*, u.full_name, u.phone, u.email, u.username, u.status AS user_status
       FROM teacher_team_members tm JOIN users u ON u.id = tm.user_id
      WHERE tm.teacher_user_id = ? ORDER BY tm.created_at DESC`, user.id
  );
  const created = sp.created ? get<any>(`SELECT id, full_name, username, email FROM users WHERE id = ?`, sp.created) : null;
  const savedText = sp.saved === "password" ? "كلمة السر اتغيرت، والجلسات القديمة للعضو اتقفلت."
    : sp.saved === "update" ? "تخصصات العضو اتحدثت."
    : sp.saved === "stopped" ? "العضو اتوقف عن الشغل."
    : sp.saved === "active" ? "العضو رجع يشتغل."
    : sp.saved ? "تم الحفظ." : "";

  return (
    <div className="page">
      <PageHead
        title="الفريق والصلاحيات"
        sub="كل عضو بيدخل بحسابه، وبيشوف صفحات تخصصه بس — الباقي مش موجود في القايمة أصلًا."
      />
      {savedText ? <div style={{ marginBottom: 14 }}><Alert tone="success">{savedText}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      {created ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">
            <div className="stack gap-6">
              <span className="strong">حساب {created.full_name} جاهز — ابعت له البيانات دي:</span>
              <span className="small">
                اسم الدخول: <Copyable value={created.username ?? created.email} label="اسم الدخول" className="strong" />
                {" · "}كلمة السر: اللي كتبتها في الفورم.
              </span>
              <span className="xs muted">يدخل من صفحة الدخول بالاسم ده بدل رقم الموبايل. أول ما يدخل بيشوف صفحات تخصصه بس.</span>
            </div>
          </Alert>
        </div>
      ) : null}

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3>أعضاء الفريق</h3>
            <span className="xs muted">{members.length ? pl(members.length, "عضو واحد", "عضوان", "أعضاء") : "مفيش أعضاء"}</span>
          </div>
          <div className="card-body stack gap-10">
            {members.length === 0 ? (
              <p className="small muted">لسه مفيش أعضاء. اعمل حساب لأول واحد من الفورم اللي جنبك.</p>
            ) : members.map((m) => {
              const specs = normalizeSpecialties(m.permissions_json);
              return (
                <div key={m.id} className="soft-panel stack gap-8">
                  <div className="row between wrap gap-8">
                    <span className="stack gap-2">
                      <span className="small strong">{m.full_name}</span>
                      <Copyable value={m.username ?? m.email ?? m.phone} label="اسم الدخول" className="small" />
                    </span>
                    <StatusBadge value={m.status === "active" ? "active" : "stopped"} />
                  </div>
                  <div className="row gap-4 wrap">
                    {specs.length ? specs.map((k) => (
                      <span key={k} className="badge badge-brand">{TEAM_SPECIALTIES.find((s) => s.key === k)?.label ?? k}</span>
                    )) : <span className="xs muted">مفيش تخصصات — مش هيشوف أي صفحة</span>}
                  </div>
                  <div className="row gap-6 wrap" style={{ alignItems: "flex-start" }}>
                    <form action={setTeamMemberStatusAction}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <SubmitButton className={`btn btn-sm ${m.status === "active" ? "btn-danger-soft" : "btn-outline"}`} confirm={m.status === "active" ? "توقف العضو عن الشغل؟ حسابه بيفضل، بس مش هيقدر يفتح حاجة." : undefined}>{m.status === "active" ? "إيقاف العضو" : "رجّعه يشتغل"}</SubmitButton>
                    </form>
                    <details>
                    <summary className="btn btn-outline btn-sm" style={{ display: "inline-flex", listStyle: "none" }}>تعديل التخصصات وكلمة السر</summary>
                    <form action={updateTeamSpecialtiesAction} className="stack gap-8" style={{ marginTop: 8 }}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <div className="row gap-12 wrap">
                        {TEAM_SPECIALTIES.map((s) => (
                          <label key={s.key} className="row gap-6 small">
                            <input className="checkbox" type="checkbox" name="specialties" value={s.key} defaultChecked={specs.includes(s.key)} />
                            {s.label}
                          </label>
                        ))}
                      </div>
                      <SubmitButton className="btn btn-outline btn-sm">احفظ التخصصات</SubmitButton>
                    </form>
                    <form action={resetTeamPasswordAction} className="row gap-6 wrap" style={{ marginTop: 8, alignItems: "flex-end" }}>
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
          <h3 style={{ fontSize: "1rem" }}>حساب عضو جديد</h3>
          <p className="xs muted" style={{ marginTop: 4 }}>
            بتكتب له اسم دخول أو جيميل وكلمة سر وتخصصاته، وهو بيدخل بيها على طول — مفيش تسجيل ذاتي.
          </p>
          <form noValidate action={createTeamAccountAction} className="form-grid-1" style={{ marginTop: 10 }}>
            <label className="field">
              <span className="label">اسم العضو</span>
              <input className="input" name="fullName" required placeholder="مثال: محمود عبد الله" />
            </label>
            <label className="field">
              <span className="label">يدخل بإيه؟</span>
              <select className="input" name="kind" defaultValue="username">
                <option value="username">اسم دخول (يوزر)</option>
                <option value="email">جيميل</option>
              </select>
            </label>
            <label className="field">
              <span className="label">اسم الدخول أو الجيميل</span>
              <input className="input mono" name="identifier" required placeholder="mahmoud.grade" />
              <span className="field-hint">اليوزر حروف إنجليزي وأرقام و . _ - من 3 لـ 32 حرف.</span>
            </label>
            <label className="field">
              <span className="label">كلمة السر</span>
              <input className="input" name="password" type="text" minLength={8} required placeholder="8 أحرف على الأقل" />
              <span className="field-hint">اكتبها بنفسك وابعتها له — مش بتظهر تاني بعد الحفظ.</span>
            </label>
            <fieldset className="field">
              <span className="label">التخصصات</span>
              <div className="stack gap-6">
                {TEAM_SPECIALTIES.map((s) => (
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
          <p className="xs muted" style={{ marginTop: 10 }}>
            العضو بيشوف صفحات تخصصه بس، والباقي مش موجود في القايمة أصلًا. أي حد بيدخل صفحة برّه تخصصه بياخد «الصفحة مش موجودة».
          </p>
          {members.length ? <p className="xs muted">عدد الأعضاء الحالي: {ar(members.length)}</p> : null}
        </section>
      </div>
    </div>
  );
}
