import Link from "next/link";
import { notFound } from "next/navigation";
import { signupAction } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui";
import { branches, grades, subjects, systems } from "@/lib/catalog";

const TITLES: Record<string, string> = {
  student: "حساب طالب", parent: "حساب ولي أمر", teacher: "حساب مدرس", academy: "حساب أكاديمية",
};

export default async function SignupRolePage({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ error?: string }> }) {
  const { role } = await params;
  const sp = await searchParams;
  if (!TITLES[role]) notFound();
  const sys = systems();
  const grd = grades();
  const brn = branches();
  const subs = subjects();

  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 720, padding: 26 }}>
      <h1 style={{ fontSize: "1.45rem" }}>{TITLES[role]}</h1>
      <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>
        {role === "teacher" || role === "academy"
          ? "الحساب يُنشأ فورًا، لكن نشر الكورسات يتطلب اعتماد الإدارة."
          : role === "student" ? "بعد التسجيل نؤكد رقم هاتفك، ثم يُراجع طلبك قبل قبول الحساب." : "اربط حساب ابنك بعد التسجيل من لوحة ولي الأمر."}
      </p>
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <form action={signupAction} className="form-grid-1">
        <input type="hidden" name="role" value={role} />
        <div className="form-grid">
          <label className="field">
            <span className="label">الاسم الكامل</span>
            <input className="input" name="full_name" required placeholder="الاسم كما في المدرسة" />
          </label>
          <label className="field">
            <span className="label">رقم الهاتف</span>
            <input className="input mono" name="phone" required placeholder="01xxxxxxxxx" inputMode="tel" />
          </label>
          <label className="field">
            <span className="label">البريد الإلكتروني (اختياري)</span>
            <input className="input" name="email" type="email" placeholder="name@example.com" />
          </label>
          <label className="field">
            <span className="label">كلمة المرور</span>
            <input className="input" name="password" type="password" required minLength={8} placeholder="٨ أحرف على الأقل" />
          </label>
        </div>

        {role === "student" && (
          <>
            <div className="divider" />
            <div className="form-grid">
              <label className="field">
                <span className="label">النظام التعليمي</span>
                <select className="select" name="system_id" required defaultValue="">
                  <option value="" disabled>اختار النظام</option>
                  {sys.map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="label">الصف</span>
                <select className="select" name="grade_id" required defaultValue="">
                  <option value="" disabled>اختار الصف</option>
                  {grd.map((g) => <option key={g.id} value={g.id}>{g.system_name} — {g.name_ar}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="label">الشعبة / المسار</span>
                <select className="select" name="branch_id" defaultValue="">
                  <option value="">بدون تحديد</option>
                  {brn.map((b) => <option key={b.id} value={b.id}>{b.system_name} — {b.grade_name} — {b.name_ar}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="label">رقم ولي الأمر</span>
                <input className="input mono" name="guardian_phone" placeholder="01xxxxxxxxx" inputMode="tel" />
              </label>
            </div>
            <fieldset className="field">
              <span className="label">المواد</span>
              <div className="row wrap gap-12" style={{ background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 14, padding: 12 }}>
                {subs.map((s) => (
                  <label key={s.id} className="row gap-6 small" style={{ minWidth: 150 }}>
                    <input className="checkbox" type="checkbox" name="subjects" value={s.id} />
                    <span>{s.name_ar} <span className="xs muted">({s.system_name})</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {role === "teacher" && (
          <>
            <div className="divider" />
            <div className="form-grid">
              <label className="field">
                <span className="label">الاسم الظاهر للطلاب</span>
                <input className="input" name="display_name" required placeholder="أ. ..." />
              </label>
              <label className="field">
                <span className="label">التخصص</span>
                <input className="input" name="specialty" required placeholder="الرياضيات" />
              </label>
              <label className="field">
                <span className="label">المحافظة</span>
                <input className="input" name="governorate" placeholder="القاهرة" />
              </label>
              <label className="field">
                <span className="label">سنوات الخبرة</span>
                <input className="input" name="years" type="number" min={0} max={60} defaultValue={0} />
              </label>
              <label className="field">
                <span className="label">قناة YouTube (اختياري)</span>
                <input className="input" name="youtube" placeholder="https://youtube.com/@..." />
              </label>
            </div>
            <label className="field">
              <span className="label">نبذة عن طريقة التدريس</span>
              <textarea className="textarea" name="bio" placeholder="اشرح أسلوبك وطريقة المتابعة." />
            </label>
            <Alert tone="info">رفع مستندات الهوية متاح داخل لوحة المدرس بعد إنشاء الحساب. لا يمكن نشر أي كورس قبل الاعتماد.</Alert>
          </>
        )}

        {role === "academy" && (
          <>
            <div className="divider" />
            <div className="form-grid">
              <label className="field">
                <span className="label">اسم الأكاديمية</span>
                <input className="input" name="academy_name" required />
              </label>
              <label className="field">
                <span className="label">المحافظة</span>
                <input className="input" name="governorate" placeholder="القاهرة" />
              </label>
            </div>
            <label className="field">
              <span className="label">عن الأكاديمية</span>
              <textarea className="textarea" name="about" />
            </label>
          </>
        )}

        <SubmitButton className="btn btn-primary btn-lg btn-block">إنشاء الحساب</SubmitButton>
      </form>
      <p className="small muted" style={{ marginTop: 14 }}>
        <Link href="/signup">تغيير نوع الحساب</Link> · <Link href="/login">لدي حساب</Link>
      </p>
    </div>
  );
}
