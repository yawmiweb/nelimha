import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { getSessionUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { BookOpen } from "lucide-react";

export const metadata = { title: "مركز المساعدة | نِلِمّها" };

const AUDIENCE_LABELS: Record<string, string> = {
  student: "دليل الطالب", parent: "دليل ولي الأمر", teacher: "دليل المدرس",
  teacher_team: "دليل فريق المدرس", admin: "دليل الإدارة",
};

export default async function HelpPage() {
  const user = await getSessionUser();
  const audience = user?.primary_role ?? "student";
  // الأكاديمية اتشالت بقرار المالك، فمقالاتها ما بتظهرش ولا لينك ليها.
  const articles = all<any>(`SELECT * FROM help_articles WHERE is_published = 1 AND audience <> 'academy' ORDER BY audience, position, title`);
  const mine = articles.filter((a) => a.audience === audience);
  const others = articles.filter((a) => a.audience !== audience);
  return (
    <>
      <PublicHeader />
      <main className="container" style={{ paddingBlock: 26 }}>
        <h1 style={{ fontSize: "1.6rem" }}>مركز المساعدة</h1>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 20 }}>
          أدلة مختصرة لكل فئة. مشاكل الحساب والتطبيق والخصوصية بتتوجّه لدعم نِلِمّها، والأسئلة العلمية لدعم المدرس.
        </p>
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body row between wrap gap-12" style={{ alignItems: "center" }}>
            <div>
              <div className="strong">لسه محتاج مساعدة؟</div>
              <div className="small muted">ابعت تذكرة للدعم من هنا، وهنرد عليك في نفس الصفحة.</div>
            </div>
            <Link href={audience === "teacher" || audience === "teacher_team" ? "/app/teacher/support" : "/app/support"} className="btn btn-primary btn-sm">افتح تذكرة دعم</Link>
          </div>
        </div>
        <div className="grid-2">
          <section className="card">
            <div className="card-head"><h3>{AUDIENCE_LABELS[audience] ?? "الدليل"}</h3>{user ? <span className="badge badge-brand">مخصص لك</span> : null}</div>
            <div className="card-body stack gap-8">
              {mine.map((a) => (
                <Link key={a.id} href={`/help/${a.slug}`} className="soft-panel row between gap-8 hoverable">
                  <span className="row gap-8"><BookOpen size={16} /> <span className="small strong">{a.title}</span></span>
                  <span className="xs muted">{a.category}</span>
                </Link>
              ))}
              {mine.length === 0 ? <p className="small muted">لا توجد مقالات لهذه الفئة بعد.</p> : null}
            </div>
          </section>
          <section className="card">
            <div className="card-head"><h3>أدلة الفئات الأخرى</h3></div>
            <div className="card-body stack gap-12">
              {Object.keys(AUDIENCE_LABELS).filter((k) => k !== audience).map((aud) => {
                const items = others.filter((a) => a.audience === aud);
                if (!items.length) return null;
                return (
                  <div key={aud}>
                    {/* لو العنوان هو نفسه اسم الفئة، مش بنكتبه مرتين ورا بعض */}
                    {items.length === 1 && items[0].title === AUDIENCE_LABELS[aud] ? null : (
                      <div className="xs muted" style={{ marginBottom: 4 }}>{AUDIENCE_LABELS[aud]}</div>
                    )}
                    {items.map((a) => (
                      <Link key={a.id} href={`/help/${a.slug}`} className="small help-link">· {a.title}</Link>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
