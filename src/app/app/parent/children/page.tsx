import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { childrenOf } from "@/lib/parent-links";
import { enrolledCourses, sharesProgress } from "@/lib/student";
import { countN, plainGrade } from "@/lib/format";
import { Users } from "@/components/icons";

/** قايمة الأبناء، الصفحة اللي كانت بتفتح 404 قبل كده. */
export default async function ParentChildrenPage() {
  const user = await requireRoles(["parent"], "/app/parent/children");
  const { granted } = childrenOf(user.id);
  return (
    <div className="page">
      <PageHead
        title="أبنائي"
        sub="كل طالب مربوط بحسابك، وتقدّمه في كورساته"
        actions={<Link href="/app/parent/link" className="btn btn-primary btn-sm">ربط طالب</Link>}
      />
      {granted.length === 0 ? (
        <div className="card">
          <Empty
            title="مفيش أبناء مرتبطين"
            hint="اربط حساب ابنك برقم هاتفه، وهو هيوافق من حسابه."
            icon={<Users size={20} />}
            action={<Link href="/app/parent/link" className="btn btn-primary btn-sm">ربط طالب</Link>}
          />
        </div>
      ) : (
        <div className="stack gap-12">
          {granted.map((l) => {
            const share = sharesProgress(l.student_user_id);
            const courses = enrolledCourses(l.student_user_id);
            const grade = all<any>(
              `SELECT g.name_ar AS grade_name FROM student_profiles sp LEFT JOIN grade_levels g ON g.id = sp.grade_level_id WHERE sp.user_id = ?`,
              l.student_user_id
            )[0];
            return (
              <section key={l.id} className="card">
                <div className="card-head">
                  <div className="row gap-8">
                    <span className="avatar">{l.full_name.slice(0, 2)}</span>
                    <div>
                      <div className="strong">{l.full_name}</div>
                      <div className="xs muted">{plainGrade(grade?.grade_name) || l.phone}</div>
                    </div>
                  </div>
                  <Link href={`/app/parent/children/${l.student_user_id}`} className="btn btn-outline btn-sm">ملف الطالب</Link>
                </div>
                <div className="card-body">
                  {share ? (
                    <p className="small" style={{ margin: 0 }}>
                      {courses.length ? countN(courses.length, "course") + " مشترك" : "مشترك في كورس لحد الآن"}
                    </p>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>{l.full_name} قافل مشاركة تقدّمه، فالتفاصيل مش ظاهرة.</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
