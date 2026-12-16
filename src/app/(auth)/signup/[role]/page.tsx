import Link from "next/link";
import { notFound } from "next/navigation";
import { signupAction } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { PasswordField } from "@/components/PasswordField";
import { Alert } from "@/components/ui";
import { branches, freelancerSpecialties, grades, systems } from "@/lib/catalog";
import { kashida } from "@/lib/kashida";

const TITLES: Record<string, string> = {
  student: "حساب طالب", parent: "حساب ولي أمر", teacher: "حساب مدرس", academy: "حساب أكاديمية",
  freelancer: "حساب فريلانسر",
};

const SUBS: Record<string, string> = {
  student: "بعد التسجيل نأكد رقم هاتفك، وبعدها بيتراجع طلبك قبل قبول الحساب.",
  parent: "بعد التسجيل تربط حساب ابنك من صفحة حسابك.",
  teacher: "الحساب بيتفتح فورًا، ونشر الكورسات بيبدأ بعد اعتماد الإدارة.",
  academy: "الحساب بيتفتح فورًا، ونشر الكورسات بيبدأ بعد اعتماد الإدارة.",
  freelancer: "بعد التسجيل بيتراجع حسابك خلال 48 ساعة، ومش بتظهر في السوق قبل الاعتماد.",
};

export default async function SignupRolePage({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ error?: string }> }) {
  const { role } = await params;
  const sp = await searchParams;
  if (!TITLES[role]) notFound();
  const sys = systems();
  const grd = grades();
  const brn = branches();
  const specialties = freelancerSpecialties();
  const isStudent = role === "student";

  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 720, padding: 26 }}>
      <h1 style={{ fontSize: "1.45rem" }}>{kashida(TITLES[role])}</h1>
      <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>{kashida(SUBS[role])}</p>
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <form action={signupAction} className="form-grid-1">
        <input type="hidden" name="role" value={role} />
        <p className="field-note">{kashida("كل الحقول مطلوبة إلا اللي مكتوب جنبها اختياري.")}</p>

        <section className="form-section">
          <h2 className="form-section-title">{kashida(isStudent ? "بيانات الطالب" : "بياناتك")}</h2>
          <div className="form-grid">
            <label className="field">
              <span className="label">{kashida("الاسم الرباعي")}</span>
              <input className="input" name="full_name" required placeholder="زي ما هو في شهادة الميلاد" autoComplete="name" />
            </label>
            <label className="field">
              <span className="label">{kashida(isStudent ? "رقم هاتف الطالب" : "رقم الهاتف")}</span>
              <input className="input mono" name="phone" required placeholder="01xxxxxxxxx" inputMode="tel" autoComplete="tel" />
            </label>
            {isStudent && (
              <label className="field">
                <span className="label">{kashida("رقم هاتف ولي الأمر")}</span>
                <input className="input mono" name="guardian_phone" required placeholder="01xxxxxxxxx" inputMode="tel" />
              </label>
            )}
          </div>
        </section>

        <section className="form-section">
          <h2 className="form-section-title">{kashida("التواصل")}</h2>
          <label className="field">
            <span className="label">
              {kashida("البريد الإلكتروني")} <span className="label-tag">{kashida("اختياري")}</span>
            </span>
            <input className="input" name="email" type="email" placeholder="name@example.com" autoComplete="email" />
            <span className="field-hint">{kashida("مش شرط لإنشاء الحساب، ولو كتبته بيتحفظ على حسابك.")}</span>
          </label>
        </section>

        {isStudent && (
          <section className="form-section">
            <h2 className="form-section-title">{kashida("الدراسة")}</h2>
            <div className="form-grid">
              <label className="field">
                <span className="label">{kashida("النظام التعليمي")}</span>
                <select className="select" name="system_id" required defaultValue="">
                  <option value="" disabled>{kashida("اختار النظام")}</option>
                  {sys.map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="label">{kashida("الصف")}</span>
                <select className="select" name="grade_id" required defaultValue="">
                  <option value="" disabled>{kashida("اختار الصف")}</option>
                  {grd.map((g) => <option key={g.id} value={g.id}>{g.system_name} — {g.name_ar}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="label">
                  {kashida("الشعبة / المسار")} <span className="label-tag">{kashida("اختياري")}</span>
                </span>
                <select className="select" name="branch_id" defaultValue="">
                  <option value="">{kashida("بدون تحديد")}</option>
                  {brn.map((b) => <option key={b.id} value={b.id}>{b.system_name} — {b.grade_name} — {b.name_ar}</option>)}
                </select>
              </label>
            </div>
          </section>
        )}

        {role === "teacher" && (
          <section className="form-section">
            <h2 className="form-section-title">{kashida("بيانات التدريس")}</h2>
            <div className="form-grid">
              <label className="field">
                <span className="label">{kashida("الاسم الظاهر للطلاب")}</span>
                <input className="input" name="display_name" required placeholder="أ. ..." />
              </label>
              <label className="field">
                <span className="label">{kashida("التخصص")}</span>
                <input className="input" name="specialty" required placeholder="الرياضيات" />
              </label>
              <label className="field">
                <span className="label">
                  {kashida("المحافظة")} <span className="label-tag">{kashida("اختياري")}</span>
                </span>
                <input className="input" name="governorate" placeholder="القاهرة" />
              </label>
              <label className="field">
                <span className="label">{kashida("سنوات الخبرة")}</span>
                <input className="input" name="years" type="number" min={0} max={60} defaultValue={0} />
              </label>
              <label className="field">
                <span className="label">
                  {kashida("قناة YouTube")} <span className="label-tag">{kashida("اختياري")}</span>
                </span>
                <input className="input" name="youtube" placeholder="https://youtube.com/@..." />
              </label>
            </div>
            <label className="field">
              <span className="label">
                {kashida("نبذة عن طريقة التدريس")} <span className="label-tag">{kashida("اختياري")}</span>
              </span>
              <textarea className="textarea" name="bio" placeholder="اشرح أسلوبك وطريقة المتابعة." />
            </label>
            <Alert tone="info">{kashida("رفع مستندات الهوية متاح من صفحة حسابك بعد إنشاء الحساب، ومفيش كورس بيتنشر قبل الاعتماد.")}</Alert>
          </section>
        )}

        {role === "freelancer" && (
          <section className="form-section">
            <h2 className="form-section-title">{kashida("شغلك")}</h2>
            <div className="form-grid">
              <label className="field">
                <span className="label">{kashida("البلد")}</span>
                <input className="input" name="country" required placeholder="مصر" />
              </label>
              <label className="field">
                <span className="label">{kashida("سنوات الخبرة")}</span>
                <input className="input" name="years" type="number" min={0} max={60} defaultValue={0} required />
              </label>
            </div>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <span className="label">{kashida("التخصصات")}</span>
              {[...new Set(specialties.map((sp) => sp.group_ar))].map((group) => (
                <div key={group} className="check-group">
                  <div className="check-group-title">{kashida(group)}</div>
                  <div className="check-grid">
                    {specialties.filter((sp) => sp.group_ar === group).map((sp) => (
                      <label key={sp.id} className="check-row">
                        <input type="checkbox" name="specialties" value={sp.id} />
                        <span>{kashida(sp.name_ar)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <span className="field-hint">{kashida("اختار تخصص واحد أو أكتر.")}</span>
            </fieldset>
            <label className="field">
              <span className="label">{kashida("نبذة قصيرة")}</span>
              <textarea className="textarea" name="bio" required placeholder="اكتب عن خبرتك والخدمات اللي بتقدمها." />
            </label>
            <label className="field">
              <span className="label">
                {kashida("روابط أعمالك")} <span className="label-tag">{kashida("اختياري")}</span>
              </span>
              <input className="input" name="portfolio_url" placeholder="https://..." dir="ltr" />
              <span className="field-hint">{kashida("معرض أعمالك بيساعد الإدارة على فهم جودة الشغل.")}</span>
            </label>
          </section>
        )}

        {role === "academy" && (
          <section className="form-section">
            <h2 className="form-section-title">{kashida("عن الأكاديمية")}</h2>
            <div className="form-grid">
              <label className="field">
                <span className="label">{kashida("اسم الأكاديمية")}</span>
                <input className="input" name="academy_name" required />
              </label>
              <label className="field">
                <span className="label">
                  {kashida("المحافظة")} <span className="label-tag">{kashida("اختياري")}</span>
                </span>
                <input className="input" name="governorate" placeholder="القاهرة" />
              </label>
            </div>
            <label className="field">
              <span className="label">
                {kashida("عن الأكاديمية")} <span className="label-tag">{kashida("اختياري")}</span>
              </span>
              <textarea className="textarea" name="about" />
            </label>
          </section>
        )}

        <section className="form-section">
          <h2 className="form-section-title">{kashida("بيانات الدخول")}</h2>
          <div className="form-grid">
            <PasswordField name="password" label="كلمة المرور" autoComplete="new-password" />
            <PasswordField name="password_confirm" label="تأكيد كلمة المرور" autoComplete="new-password" />
          </div>
          <span className="field-hint">{kashida("٨ أحرف على الأقل.")}</span>
        </section>

        <SubmitButton className="btn btn-primary btn-lg btn-block" pendingText="بيتبعت…">{kashida("إرسال طلب إنشاء الحساب")}</SubmitButton>
      </form>
      <p className="small muted" style={{ marginTop: 14 }}>
        <Link href="/signup">{kashida("تغيير نوع الحساب")}</Link> · <Link href="/login">{kashida("لدي حساب")}</Link>
      </p>
    </div>
  );
}
