import Link from "next/link";
import { countN, latinDigits } from "@/lib/format";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { Avatar } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { subjectIconKey } from "@/lib/subject-icon";
import { all } from "@/lib/db";
import { PALETTES } from "@/components/CourseCard";

// لون ثابت لكل مادة: كل مدرسي الكيمياء بنفس اللون، والفيزياء بلون تاني.
const SUBJECT_COLOR: Record<string, number> = {
  subMath: 0, subPhysics: 1, subChemistry: 2, subBiology: 3,
  subLanguage: 4, subHistory: 5, subGeography: 1, subPhilosophy: 5, catalog: 0,
};
const coverColor = (specialty?: string | null) => PALETTES[SUBJECT_COLOR[subjectIconKey(specialty)] ?? 0];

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
            <Link key={t.user_id} href={`/teachers/${t.user_id}`} className={`card tcard hoverable theme-${t.theme_key}`}>
              {/* غلاف المدرس زي غلاف صفحته: صورته لو رفعها، وأيقونة مادته لو ما رفعش */}
              <div
                className="tcard-cover"
                style={t.cover_asset_id
                  ? { backgroundImage: `url(/api/files/${t.cover_asset_id})` }
                  : { backgroundImage: `linear-gradient(120deg, ${coverColor(t.specialty).c1}, ${coverColor(t.specialty).c2})` }}
              >
                {t.cover_asset_id ? null : (
                  <span className="tcard-cover-mark" aria-hidden="true"><Icon k={subjectIconKey(t.specialty)} size={44} /></span>
                )}
              </div>
              <div className="tcard-body">
                <div className="tcard-head">
                  <span className="tcard-avatar"><Avatar name={t.display_name} size="lg" /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="strong">{t.display_name}</div>
                    <div className="xs muted">{t.headline}</div>
                  </div>
                </div>
                <p className="small muted tcard-bio">{latinDigits(t.bio)}</p>
                <div className="row gap-6 wrap">
                  <span className="badge badge-success">معتمد</span>
                  <span className="badge">{countN(t.courses_count, "course")}</span>
                  {t.governorate ? <span className="badge">{t.governorate}</span> : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
