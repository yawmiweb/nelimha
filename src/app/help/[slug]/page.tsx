import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { get } from "@/lib/db";
import { latinDigits } from "@/lib/format";

export default async function HelpArticle({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // الأكاديمية مش جزء من المنصة، فصفحتها مش موجودة.
  if (slug === "academy-guide") notFound();
  const article = get<any>(`SELECT * FROM help_articles WHERE slug = ? AND is_published = 1`, slug);
  if (!article) notFound();
  return (
    <>
      <PublicHeader />
      <main className="container container-narrow" style={{ paddingBlock: 26 }}>
        <Link href="/help" className="small muted">← مركز المساعدة</Link>
        <h1 style={{ fontSize: "1.5rem", marginTop: 10 }}>{latinDigits(article.title)}</h1>
        <p className="xs muted" style={{ marginBottom: 16 }}>{article.category}</p>
        <div className="card card-pad">
          <p style={{ lineHeight: 2, fontSize: ".98rem", maxWidth: "70ch" }}>{latinDigits(article.body_md)}</p>
        </div>
        <div className="card card-pad" style={{ marginTop: 16, background: "var(--primary-soft)", border: 0 }}>
          <p className="small strong">لم تحل المشكلة؟</p>
          <p className="small muted" style={{ marginTop: 4 }}>
            افتح تذكرة من داخل حسابك: مشاكل الحساب والتطبيق → دعم نِلِمّها. الأسئلة العلمية ومحتوى الكورس → دعم المدرس.
          </p>
          <Link href="/app" className="btn btn-primary btn-sm" style={{ marginTop: 10 }}>الدخول إلى المنصة</Link>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
