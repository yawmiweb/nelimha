import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { CourseCard } from "@/components/CourseCard";
import { Empty } from "@/components/ui";
import { publishedCourses, systems, grades, subjects } from "@/lib/catalog";
import Link from "next/link";
import { Search } from "lucide-react";

export const metadata = { title: "الكورسات | نِلِمّها" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const courses = publishedCourses({ system: sp.system, grade: sp.grade, subject: sp.subject, price: sp.price, q: sp.q });
  const systemList = systems();
  const gradeList = grades().filter((g: any) => !sp.system || g.system_id === sp.system);
  const subjectList = subjects().filter((s: any) => !sp.system || s.system_id === sp.system);

  const href = (patch: Record<string, string | undefined>) => {
    const next: Record<string, string | undefined> = { system: sp.system, grade: sp.grade, subject: sp.subject, price: sp.price, q: sp.q, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/courses${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PublicHeader />
      <main className="container discover">
        <header className="d-head">
          <h1>اكتشف الكورسات</h1>
          <p className="small muted">اختار نظامك وصفك، وشوف الكورسات المتاحة على طول.</p>
        </header>

        <form className="d-search" action="/courses">
          {sp.system ? <input type="hidden" name="system" value={sp.system} /> : null}
          {sp.grade ? <input type="hidden" name="grade" value={sp.grade} /> : null}
          {sp.subject ? <input type="hidden" name="subject" value={sp.subject} /> : null}
          {sp.price ? <input type="hidden" name="price" value={sp.price} /> : null}
          <Search size={16} className="d-search-icon" />
          <input className="d-search-input" name="q" defaultValue={sp.q ?? ""} placeholder="ابحث باسم الكورس أو المدرس" aria-label="بحث" />
        </form>

        <div className="d-filters">
          <div className="d-row">
            <span className="d-label">النظام</span>
            <div className="d-chips">
              <Link className={`chip ${!sp.system ? "chip-on" : ""}`} href={href({ system: undefined, grade: undefined, subject: undefined })}>الكل</Link>
              {systemList.map((s: any) => (
                <Link key={s.id} className={`chip ${sp.system === s.id ? "chip-on" : ""}`} href={href({ system: s.id, grade: undefined, subject: undefined })}>{s.name_ar}</Link>
              ))}
            </div>
          </div>
          <div className="d-row">
            <span className="d-label">الصف</span>
            <div className="d-chips d-chips-scroll">
              <Link className={`chip ${!sp.grade ? "chip-on" : ""}`} href={href({ grade: undefined })}>الكل</Link>
              {gradeList.map((g: any) => (
                <Link key={g.id} className={`chip ${sp.grade === g.id ? "chip-on" : ""}`} href={href({ grade: g.id })}>{g.name_ar}</Link>
              ))}
            </div>
          </div>
          <div className="d-row">
            <span className="d-label">المادة</span>
            <div className="d-chips d-chips-scroll">
              <Link className={`chip ${!sp.subject ? "chip-on" : ""}`} href={href({ subject: undefined })}>الكل</Link>
              {subjectList.map((s: any) => (
                <Link key={s.id} className={`chip ${sp.subject === s.id ? "chip-on" : ""}`} href={href({ subject: s.id })}>{s.name_ar}</Link>
              ))}
            </div>
          </div>
          <div className="d-summary">
            <span className="small muted">{courses.length} كورس متاح</span>
            <Link className={`d-toggle ${sp.price === "free" ? "on" : ""}`} href={href({ price: sp.price === "free" ? undefined : "free" })}>
              <span className="d-toggle-dot" /> مجاني فقط
            </Link>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="card"><Empty title="لا توجد كورسات مطابقة" hint="جرّب تشيل بعض الفلاتر أو تغيّر كلمة البحث." /></div>
        ) : (
          <div className="grid-cards d-grid">{courses.map((c: any) => <CourseCard key={c.id} course={c} />)}</div>
        )}
      </main>
      <PublicFooter />
    </>
  );
}
