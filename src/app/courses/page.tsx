import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { CourseCard } from "@/components/CourseCard";
import { Empty } from "@/components/ui";
import { publishedCourses, systems, grades, subjects } from "@/lib/catalog";
import Link from "next/link";
import { Search } from "@/components/icons";
import { Icon } from "@/lib/icons";
import { subjectIconKey } from "@/lib/subject-icon";
import { PlatformCover } from "@/components/PlatformCover";
import { countN, plainGrade } from "@/lib/format";

export const metadata = { title: "الكورسات | نِلِمّها" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const courses = publishedCourses({ system: sp.system, grade: sp.grade, subject: sp.subject, price: sp.price, q: sp.q });
  const systemList = systems();
  // من غير نظام مختار: صف واحد لكل اسم، عشان «الصف الأول الثانوي» ما يتكررش أربع مرات.
  const gradeList = (() => {
    const list = grades().filter((g: any) => !sp.system || g.system_id === sp.system);
    const seen = new Set<string>();
    return list.filter((g: any) => {
      const key = plainGrade(g.name_ar);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })();
  // مادة من غير ولا كورس منشور = فلتر بيوصل لصفحة فاضية، فمابنعرضهاش.
  const usedSubjects = new Set(publishedCourses({}).map((c: any) => String(c.subject_id ?? "")).filter(Boolean));
  const subjectList = subjects().filter((s: any) => (!sp.system || s.system_id === sp.system) && (usedSubjects.has(s.id) || sp.subject === s.id));

  const href = (patch: Record<string, string | undefined>) => {
    const next: Record<string, string | undefined> = { system: sp.system, grade: sp.grade, subject: sp.subject, price: sp.price, q: sp.q, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/courses${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PublicHeader />
      <main className="container discover">
        <div style={{ marginBottom: 18 }}><PlatformCover variant="discover" /></div>
        <header className="d-head">
          <div className="d-head-row">
            <h1>الكورسات</h1>
            <span className="d-count">{countN(courses.length, "course")}</span>
          </div>
          <p className="d-sub">اختار نظامك وصفّك، والكورسات بتظهر على طول.</p>
        </header>

        <form className="d-search" action="/courses">
          {sp.system ? <input type="hidden" name="system" value={sp.system} /> : null}
          {sp.grade ? <input type="hidden" name="grade" value={sp.grade} /> : null}
          {sp.subject ? <input type="hidden" name="subject" value={sp.subject} /> : null}
          {sp.price ? <input type="hidden" name="price" value={sp.price} /> : null}
          <Search size={17} className="d-search-icon" />
          <input className="d-search-input" name="q" defaultValue={sp.q ?? ""} placeholder="ابحث عن كورس أو مدرس..." aria-label="بحث" />
        </form>

        <div id="courses" className="d-filters" style={{ scrollMarginTop: 90 }}>
          <div className="d-fgroup">
            <span className="d-flabel">النظام</span>
            <div className="d-chips d-chips-scroll">
              <Link className={`chip ${!sp.system ? "chip-on" : ""}`} href={href({ system: undefined, grade: undefined, subject: undefined })}>كل الأنظمة</Link>
              {systemList.map((s: any) => (
                <Link key={s.id} className={`chip ${sp.system === s.id ? "chip-on" : ""}`} href={href({ system: s.id, grade: undefined, subject: undefined })}>{s.name_ar}</Link>
              ))}
            </div>
          </div>

          <div className="d-fgroup">
            <span className="d-flabel">الصف</span>
            {sp.system ? (
              <div className="d-chips d-chips-scroll">
                <Link className={`chip ${!sp.grade ? "chip-on" : ""}`} href={href({ grade: undefined })}>كل الصفوف</Link>
                {gradeList.map((g: any) => (
                  <Link key={g.id} className={`chip ${sp.grade === g.id ? "chip-on" : ""}`} href={href({ grade: g.id })}>{plainGrade(g.name_ar)}</Link>
                ))}
              </div>
            ) : (
              <span className="d-fnote">اختار النظام الأول، وبعدها تختار الصف.</span>
            )}
          </div>

          <div className="d-fgroup">
            <span className="d-flabel">المادة</span>
            <div className="d-chips d-chips-scroll">
              <Link className={`chip ${!sp.subject ? "chip-on" : ""}`} href={href({ subject: undefined })}>كل المواد</Link>
              {subjectList.map((s: any) => (
                <Link key={s.id} className={`chip ${sp.subject === s.id ? "chip-on" : ""}`} href={href({ subject: s.id })}><Icon k={subjectIconKey(s.name_ar)} size={13} />{s.name_ar}</Link>
              ))}
            </div>
          </div>

          <div className="d-fgroup">
            <span className="d-flabel">السعر</span>
            <div className="d-chips">
              <Link className={`d-switch ${sp.price === "free" ? "is-on" : ""}`} href={href({ price: sp.price === "free" ? undefined : "free" })} aria-pressed={sp.price === "free"}>
                <span className="d-switch-dot" aria-hidden />
                مجاني بس
              </Link>
            </div>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="card"><Empty title="لا توجد كورسات مطابقة" hint="جرّب تشيل بعض الفلاتر أو تغيّر كلمة البحث." /></div>
        ) : (
          <div className="d-grid">{courses.map((c: any) => <CourseCard key={c.id} course={c} />)}</div>
        )}
      </main>
      <PublicFooter />
    </>
  );
}
