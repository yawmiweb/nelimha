import Link from "next/link";
import { readAuthFlash } from "@/lib/auth-flash";
import { notFound, redirect } from "next/navigation";
import { signupAction } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { PasswordField } from "@/components/PasswordField";
import { Alert } from "@/components/ui";
import { branches, freelancerSpecialties, governorates, grades, systems } from "@/lib/catalog";
import { Select } from "@/components/Select";
import { AcademicFields } from "@/components/AcademicFields";
import { DocumentDropzone } from "@/components/DocumentDropzone";
import { FieldValidation } from "@/components/FieldValidation";
import { kashida } from "@/lib/kashida";
import { SpecialtySelect } from "@/components/SpecialtySelect";

const TITLES: Record<string, string> = {
  student: "حساب طالب", parent: "حساب ولي أمر", teacher: "حساب مدرس", academy: "حساب أكاديمية",
  freelancer: "حساب فريلانسر",
};

const SUBS: Record<string, string> = {
  student: "بعد التسجيل نأكد رقم هاتفك، وبعدها بيتراجع طلبك قبل قبول الحساب.",
  parent: "بعد التسجيل تربط حساب ابنك من صفحة حسابك.",
  teacher: "بتسجّل، وبتراجع بياناتك عادةً خلال 48 ساعة. وفي الوقت ده تقدر تجهّز كورسك كمسودة، والنشر بيتفتح بعد الاعتماد.",
  academy: "الحساب بيتفتح فورًا، ونشر الكورسات بيبدأ بعد اعتماد الإدارة.",
  freelancer: "بعد التسجيل بيتراجع حسابك خلال 48 ساعة، ومش بتظهر في السوق قبل الاعتماد.",
};

function parseErrs(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

export default async function SignupRolePage({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ error?: string }> }) {
  const { role } = await params;
  const sp = await searchParams;
  const flash = await readAuthFlash();
  const errs = flash.errs ?? {};
  if (!TITLES[role]) notFound();
  // دور الأكاديمية اتشال من المنتج، وكان بيفشل على السيرفر (مفيش صف ليه في جدول الأدوار).
  // بنقفل الصفحة بدل ما نسيب زرار بيقف ساكت.
  if (role === "academy") redirect("/signup");
  // مساحة الفريلانسر لسه بتتبني، فمفيش فورم تسجيل ليه لحد ما تفتح.
  if (role === "freelancer") {
    return (
      <div className="card card-pad" style={{ width: "100%", maxWidth: 560, padding: 26 }}>
        <h1 style={{ fontSize: "1.45rem" }}>{kashida("حساب فريلانسر")}</h1>
        <p className="muted small" style={{ marginTop: 6 }}>{kashida("التسجيل كفريلانسر لم يُفتح بعد. سيتاح عند اكتمال مساحة الفريلانسر في المنصة.")}</p>
        <Link href="/signup" className="btn btn-outline btn-sm" style={{ marginTop: 14 }}>{kashida("رجوع لاختيار نوع الحساب")}</Link>
      </div>
    );
  }
  const sys = systems();
  const grd = grades();
  const brn = branches();
  const specialties = freelancerSpecialties();
  const govs = governorates();
  const govOptions = [{ value: "", label: "اختار المحافظة" }, ...govs.map((g) => ({ value: g.id, label: g.name_ar }))];
  const isStudent = role === "student";

  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 720, padding: 26 }}>
      <h1 style={{ fontSize: "1.45rem" }}>{kashida(TITLES[role])}</h1>
      <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>{kashida(SUBS[role])}</p>
      {flash.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{flash.error}</Alert></div> : null}

      <form action={signupAction} className="form-grid-1" encType="multipart/form-data" data-validate noValidate>
        <FieldValidation initialErrors={errs} clearFlash />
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
              <input className="input mono" name="phone" required placeholder="رقم الموبايل" inputMode="tel" autoComplete="tel" />
            </label>
            {isStudent && (
              <label className="field">
                <span className="label">{kashida("رقم هاتف ولي الأمر")}</span>
                <input className="input mono" name="guardian_phone" required placeholder="رقم الموبايل" inputMode="tel" />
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
            <AcademicFields
              systems={sys.map((x) => ({ id: x.id, name_ar: x.name_ar }))}
              grades={grd.map((g) => ({ id: g.id, system_id: g.system_id, name_ar: g.name_ar }))}
              branches={brn.map((b) => ({ id: b.id, grade_level_id: b.grade_level_id, name_ar: b.name_ar }))}
            />
            <div className="form-grid">
              <div className="field">
                <span className="label">{kashida("المحافظة")}</span>
                <Select name="governorate" options={govOptions} placeholder="اختار المحافظة" />
              </div>
              <div className="field">
                <span className="label">{kashida("النوع")}</span>
                <Select name="gender" options={[{ value: "male", label: "ذكر" }, { value: "female", label: "أنثى" }]} placeholder="اختار النوع" />
              </div>
              <div className="field">
                <span className="label">{kashida("الديانة")}</span>
                <Select name="religion" options={[{ value: "muslim", label: "مسلم" }, { value: "christian", label: "مسيحي" }, { value: "other", label: "أخرى" }]} placeholder="اختار الديانة" />
              </div>
              <div className="field">
                <span className="label">{kashida("اللغة التانية")}</span>
                <Select name="second_language" options={[{ value: "french", label: "فرنساوي" }, { value: "german", label: "ألماني" }, { value: "italian", label: "إيطالي" }, { value: "spanish", label: "إسباني" }, { value: "none", label: "مفيش" }]} placeholder="اختار اللغة" />
              </div>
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
                <Select name="governorate" options={govOptions} placeholder="اختار المحافظة" />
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
                {kashida("نبذة عن طريقة التدريس")} <span className="label-tag">{kashida("مطلوب")}</span>
              </span>
              <textarea className="textarea" name="bio" required placeholder="اشرح أسلوبك وطريقة المتابعة." />
              <span className="hint">{kashida("بتظهر على صفحتك للطلاب، وسطرين كفاية.")}</span>
            </label>
            <DocumentDropzone label="صورة بطاقة الرقم القومي" hint="بتتشاف من فريق المراجعة بس، ومش بتظهر لأي طالب." />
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
            <SpecialtySelect options={specialties.map((sp) => ({ value: sp.id, label: sp.name_ar, group: sp.group_ar }))} />
            <label className="field">
              <span className="label">{kashida("نبذة قصيرة")}</span>
              <textarea className="textarea" name="bio" required placeholder="اكتب عن خبرتك والخدمات اللي بتقدمها." />
            </label>
            <label className="field">
              <span className="label">
                {kashida("روابط أعمالك")} <span className="label-tag">{kashida("اختياري")}</span>
              </span>
              <input className="input" name="portfolio_url" placeholder="https://..." dir="ltr" />
              <span className="field-hint">{kashida("معرض أعمالك بيساعد الإدارة على فهم جودة الشغل، ولو اخترت فريلانسر حر بيساعد في الموافقة.")}</span>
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

        {isStudent && (
          <section className="form-section">
            <h2 className="form-section-title">{kashida("مستند الهوية")}</h2>
            <DocumentDropzone label="صورة بطاقة الرقم القومي أو شهادة الميلاد" hint="الاعتماد بيتعمل على المستند ده، وبيتشاف من فريق المراجعة بس." />
          </section>
        )}

        {role === "freelancer" && (
          <section className="form-section">
            <h2 className="form-section-title">{kashida("مستند الهوية")}</h2>
            <DocumentDropzone label="صورة بطاقة الرقم القومي" hint="الاعتماد بيتعمل على المستند ده، وبيتشاف من فريق المراجعة بس." />
          </section>
        )}

        <section className="form-section">
          <h2 className="form-section-title">{kashida("بيانات الدخول")}</h2>
          <div className="form-grid">
            <PasswordField name="password" label="كلمة المرور" autoComplete="new-password" />
            <PasswordField name="password_confirm" label="تأكيد كلمة المرور" autoComplete="new-password" />
          </div>
          <span className="field-hint">{kashida("8 أحرف على الأقل.")}</span>
        </section>

        <section className="form-section">
          <h2 className="form-section-title">{kashida("رسايل واتساب")}</h2>
          <label className="pref-row">
            <span className="stack gap-2">
              <span className="small">{kashida("أوافق إن المدرسين يبعتولي رسايل متابعة على واتساب")}</span>
              <span className="field-hint">{kashida("اختياري، وتقدر تقفلها أو تفتحها في أي وقت من صفحة الإعدادات.")}</span>
            </span>
            <input className="switch" type="checkbox" name="wa_optin" value="1" />
          </label>
        </section>

        <section className="form-section">
          <h2 className="form-section-title">{kashida("الموافقة")}</h2>
          <label className="pref-row">
            <span className="stack gap-2">
              <span className="small">{kashida("أوافق على شروط استخدام نِلِمّها وسياسة الخصوصية")}</span>
              <span className="field-hint">{kashida("محتاج توافق قبل ما الطلب يتبعت، بنحفظ وقت الموافقة مع الحساب.")}</span>
            </span>
            <input className="switch" type="checkbox" name="terms" value="1" required />
          </label>
        </section>

        <SubmitButton className="btn btn-primary btn-lg btn-block" pendingText="بيتبعت…">{kashida("إرسال طلب إنشاء الحساب")}</SubmitButton>
      </form>
      <p className="small" style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <Link href="/login" className="link-strong">{kashida("لدي حساب")}</Link>
        <span className="muted" aria-hidden>·</span>
        <Link href="/signup" className="link-quiet">{kashida("تغيير نوع الحساب")}</Link>
      </p>
    </div>
  );
}
