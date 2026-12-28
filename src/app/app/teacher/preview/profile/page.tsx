import { BookOpen } from "@/components/icons";
import { Empty } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { PreviewBar } from "@/components/PreviewBar";
import { ar, latinDigits } from "@/lib/format";
import { CourseArt, courseArt } from "@/components/CourseCard";

export default async function PreviewProfile() {
  const user = await requireTeacherArea("/app/teacher/preview/profile", ["teacher", "teacher_team", "academy", "admin"]);
  const profile = get<any>(`SELECT tp.*, u.full_name, u.phone FROM teacher_profiles tp JOIN users u ON u.id = tp.user_id WHERE tp.user_id = ?`, user.id);
  const courses = all<any>(
    `SELECT c.*, sub.name_ar AS subject_name FROM courses c LEFT JOIN subjects sub ON sub.id = c.subject_id
     WHERE c.teacher_user_id = ? AND c.status = 'published'`, user.id);
  const name = profile?.display_name ?? user.full_name;
  return (
    <>
      <PreviewBar label={`معاينة صفحتك العامة: ${name}`} exitHref="/app/teacher/profile" />
      <div className="page stack gap-16">
        <div className="card card-pad row gap-16 wrap">
          <span className="avatar" style={{ width: 72, height: 72, fontSize: "1.4rem" }}>{name.slice(0, 1)}</span>
          <div className="grow">
            <h1 style={{ fontSize: "1.5rem" }}>{name}</h1>
            <p className="small muted">{profile?.specialty ?? "مدرس"} · {profile?.governorate ?? "مصر"} · خبرة {ar(profile?.years_experience ?? 0)} سنة</p>
            <p className="small" style={{ marginTop: 6 }}>{profile?.bio ? latinDigits(profile.bio) : "لا يوجد وصف بعد، اكتب نبذة من صفحة «صفحتي العامة»."}</p>
          </div>
        </div>
        <section className="card">
          <div className="card-head"><h3>كورساته المنشورة {courses.length > 0 ? <span className="badge">{ar(courses.length)}</span> : null}</h3></div>
          <div className="card-body grid-3">
            {courses.map((c) => (
              <div key={c.id} className="cover-card">
                <div className="cover">
                  {c.cover_svg ? (
                    <div className="ccard-art-svg" dangerouslySetInnerHTML={{ __html: c.cover_svg }} />
                  ) : (
                    <CourseArt seed={courseArt(c).seed} glyph={courseArt(c).glyph} index={courseArt(c).index} />
                  )}
                </div>
                <div className="cover-body"><h3 style={{ fontSize: ".95rem" }}>{c.title}</h3></div>
              </div>
            ))}
            {courses.length === 0 ? <Empty icon={<BookOpen size={22} />} title="مفيش كورسات منشورة" hint="الكورسات اللي تنشرها هيظهر هنا بالشكل اللي الطالب هيشوفه." /> : null}
          </div>
        </section>
      </div>
    </>
  );
}
