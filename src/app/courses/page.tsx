import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { CourseCard } from "@/components/CourseCard";
import { Empty } from "@/components/ui";
import { publishedCourses, systems, grades, subjects } from "@/lib/catalog";
import { Search } from "lucide-react";

export const metadata = { title: "الكورسات | نِلِمّها" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const courses = publishedCourses({ system: sp.system, grade: sp.grade, subject: sp.subject, price: sp.price, q: sp.q });
  return (
    <>
      <PublicHeader />
      <main className="container" style={{ paddingBlock: 26 }}>
        <h1 style={{ fontSize: "1.6rem" }}>اكتشف الكورسات</h1>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>فلتر بالنظام التعليمي والصف والمادة، وشوف تفاصيل كل كورس قبل الاشتراك.</p>
        <form className="card card-pad" style={{ marginBottom: 20 }}>
          <div className="form-grid">
            <label className="field">
              <span className="label">بحث</span>
              <input className="input" name="q" defaultValue={sp.q ?? ""} placeholder="اسم الكورس أو كلمة" />
            </label>
            <label className="field">
              <span className="label">النظام التعليمي</span>
              <select className="select" name="system" defaultValue={sp.system ?? ""}>
                <option value="">الكل</option>
                {systems().map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="label">الصف</span>
              <select className="select" name="grade" defaultValue={sp.grade ?? ""}>
                <option value="">الكل</option>
                {grades().map((g) => <option key={g.id} value={g.id}>{g.system_name} — {g.name_ar}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="label">المادة</span>
              <select className="select" name="subject" defaultValue={sp.subject ?? ""}>
                <option value="">الكل</option>
                {subjects().map((s) => <option key={s.id} value={s.id}>{s.name_ar} ({s.system_name})</option>)}
              </select>
            </label>
            <label className="field">
              <span className="label">السعر</span>
              <select className="select" name="price" defaultValue={sp.price ?? ""}>
                <option value="">الكل</option>
                <option value="free">مجاني</option>
                <option value="paid">مدفوع</option>
              </select>
            </label>
            <div className="field" style={{ justifyContent: "end" }}>
              <button className="btn btn-primary" type="submit"><Search size={16} /> بحث</button>
            </div>
          </div>
        </form>
        {courses.length === 0 ? (
          <div className="card"><Empty title="لا توجد كورسات مطابقة" hint="جرّب تشيل بعض الفلاتر أو تغيّر كلمة البحث." /></div>
        ) : (
          <>
            <p className="small muted" style={{ marginBottom: 10 }}>{courses.length} كورس</p>
            <div className="grid-cards">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          </>
        )}
      </main>
      <PublicFooter />
    </>
  );
}
