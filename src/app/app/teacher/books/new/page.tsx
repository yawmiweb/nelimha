import Link from "next/link";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { createBookPageAction } from "../actions";

/**
 * صفحة إضافة كتاب لوحدها: الغلاف والاسم والسعر في مكان واسع،
 * بدل فورم مضغوط جوه صفحة الكتب. الحقول الاختيارية مكتوب جنبها إنها اختيارية،
 * وأي رقم بنكتبه بيتحفظ زي ما هو، ومفيش سعر بنخترعه لو المدرس سيبه فاضي.
 */
export default async function NewBookPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/books/new", ["teacher", "teacher_team"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const subjects = all<any>(`SELECT id, name_ar FROM subjects ORDER BY name_ar`);

  return (
    <div className="page stack gap-16">
      <PageHead
        title="إضافة كتاب"
        sub="الغلاف والاسم، والباقي زي ما تحب. الطلاب بيشوفوا الكتاب بعد ما تحفظه."
        actions={<Link href="/app/teacher/books" className="btn btn-outline btn-sm">رجوع للكتب</Link>}
      />
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <form action={createBookPageAction} className="booknew">
        <div className="stack gap-16">
          <section className="card card-pad stack gap-14">
            <h3 className="booknew-h">بيانات الكتاب</h3>
            <label className="field">
              <span className="label">اسم الكتاب</span>
              <input className="input" name="title" required minLength={3} placeholder="ملزمة التفاضل والتكامل" autoFocus />
            </label>
            <div className="booknew-row">
              <label className="field">
                <span className="label">الكورس</span>
                <select className="input" name="courseId" defaultValue="">
                  <option value="">من غير كورس</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
                <span className="field-hint">من غير كورس يعني الكتاب بيظهر لكل الطلاب في المتجر، والمادة بتتحدد من الحقل اللي تحت.</span>
              </label>
              <label className="field">
                <span className="label">المادة <span className="opt">اختياري</span></span>
                <select className="input" name="subjectId" defaultValue="">
                  <option value="">من غير مادة</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
                </select>
                <span className="field-hint">المادة بتظهر على كارت الكتاب في المتجر، حتى لو الكتاب مش مربوط بكورس.</span>
              </label>
              <label className="field">
                <span className="label">المؤلف <span className="opt">اختياري</span></span>
                <input className="input" name="author" placeholder="اسم المؤلف" />
              </label>
            </div>
            <label className="field">
              <span className="label">وصف قصير <span className="opt">اختياري</span></span>
              <textarea className="textarea" name="description" rows={3} placeholder="سطرين يقولوا الكتاب فيه إيه" />
            </label>
          </section>

          <section className="card card-pad stack gap-14">
            <h3 className="booknew-h">السعر والنسخ</h3>
            <div className="booknew-row">
              <label className="field">
                <span className="label">السعر بالجنيه <span className="opt">اختياري</span></span>
                <input className="input" name="price" type="number" min={0} step={1} placeholder="120" inputMode="numeric" />
                <span className="field-hint">لو سبته فاضي، الطالب بيطلب الكتاب والسعر يتحدد معاك.</span>
              </label>
              <label className="field">
                <span className="label">عدد النسخ <span className="opt">اختياري</span></span>
                <input className="input" name="stock" type="number" min={0} step={1} placeholder="50" inputMode="numeric" />
                <span className="field-hint">لو سبته فاضي، مفيش حد أقصى للنسخ.</span>
              </label>
            </div>
          </section>
        </div>

        <aside className="stack gap-16">
          <section className="card card-pad stack gap-10">
            <h3 className="booknew-h">الغلاف</h3>
            <label className="booknew-cover">
              <input type="file" name="cover" accept="image/png,image/jpeg,image/webp" className="booknew-file sr-only" />
              <span className="booknew-cover-box">
                <span className="booknew-cover-plus">+</span>
                <span className="booknew-cover-t">صورة الغلاف</span>
              </span>
            </label>
            <p className="xs muted" style={{ margin: 0 }}>صورة مربعة أفضل حاجة، وأقل من 5 ميجا. لو سيبتها فاضية، الكتاب بيظهر باسمه بس.</p>
          </section>

          <section className="card card-pad stack gap-10">
            <SubmitButton className="btn btn-primary btn-lg" pendingText="بيتحفظ…">أضف الكتاب</SubmitButton>
            <p className="xs muted" style={{ margin: 0 }}>الكتاب بيتحفظ باسمك، وتقدر توقفه أو ترجّعه من صفحة الكتب.</p>
          </section>
        </aside>
      </form>
    </div>
  );
}
