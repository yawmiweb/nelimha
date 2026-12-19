import Link from "next/link";
import { countN, latinDigits } from "@/lib/format";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { Avatar } from "@/components/ui";
import { all } from "@/lib/db";

export const metadata = { title: "المدرسون | نِلِمّها" };

export default async function TeachersPage() {
  const teachers = all<any>(
    `SELECT tp.*, u.id AS user_id,
       (SELECT COUNT(*) FROM courses c WHERE c.teacher_user_id = u.id AND c.status = 'published') AS courses_count
     FROM teacher_profiles tp JOIN users u ON u.id = tp.user_id WHERE tp.status = 'approved' ORDER BY tp.display_name`
  );
  return (
    <>
      <PublicHeader />
      <main className="container" style={{ paddingBlock: 26 }}>
        <h1 style={{ fontSize: "1.6rem" }}>المدرسون المعتمدون</h1>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 18 }}>كل مدرس له صفحة عامة، كورسات، ووسائل دعم يحددها بنفسه.</p>
        <div className="grid-cards">
          {teachers.map((t) => (
            <Link key={t.user_id} href={`/teachers/${t.user_id}`} className={`card card-pad hoverable theme-${t.theme_key}`} style={{ display: "block" }}>
              <div className="row gap-12">
                <Avatar name={t.display_name} size="lg" />
                <div>
                  <div className="strong">{t.display_name}</div>
                  <div className="xs muted">{t.headline}</div>
                </div>
              </div>
              <p className="small muted" style={{ marginTop: 10, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{latinDigits(t.bio)}</p>
              <div className="row gap-6 wrap" style={{ marginTop: 10 }}>
                <span className="badge badge-success">معتمد</span>
                <span className="badge">{countN(t.courses_count, "course")}</span>
                {t.governorate ? <span className="badge">{t.governorate}</span> : null}
              </div>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
