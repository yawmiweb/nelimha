import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Download } from "@/components/icons";
import { canAccessAsset, getAsset, requireUser } from "@/lib/access";
import { notesFor } from "@/lib/pdf-notes";
import { get } from "@/lib/db";
import { FullPdfViewer } from "@/components/FullPdfViewer";

/**
 * عارض الملفات صفحة كاملة.
 *
 * الملف مش لوحة جوه صفحة: الصفحة كلها للملف، والشريط فوق بس هو اللي فيه
 * الرجوع والعنوان ورقم الصفحة والتحميل. الطالب بيقرأ ويكتب بالقلم على مساحة
 * الشاشة كلها، والتعليقات محفوظة على حسابه زي أي مكان تاني.
 */
export default async function StudentFilePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/app/student/files/${id}`);
  const asset = getAsset(id);
  if (!asset) notFound();
  if (!canAccessAsset(user, asset)) redirect(`/app/student/courses?error=${encodeURIComponent("الملف ده مش متاح لحسابك.")}`);

  // العنصر اللي الملف جاي منه: منه بنعرف الكورس والرجوع لمكانه الصح.
  const item = get<any>(
    `SELECT ci.id, ci.title, ci.type, u.course_id
       FROM content_items ci
       JOIN lecture_sections ls ON ls.id = ci.section_id
       JOIN lectures l ON l.id = ls.lecture_id
       JOIN course_units u ON u.id = l.unit_id
      WHERE ci.media_asset_id = ?
      ORDER BY ci.created_at LIMIT 1`, id
  );
  const from = sp.from ?? item?.id ?? null;
  const backHref = from ? `/app/student/items/${from}` : item?.course_id ? `/app/student/courses/${item.course_id}` : "/app/student/courses";
  const notes = notesFor(user.id, id);

  return (
    <div className="filepage">
      <header className="filepage-bar">
        <Link className="btn btn-ghost btn-sm" href={backHref}>
          <ChevronRight size={16} /> رجوع
        </Link>
        <span className="filepage-title">{item?.title ?? asset.original_name ?? "ملف"}</span>
        <a className="btn btn-outline btn-sm" href={`/api/files/${id}?download=1`} download>
          <Download size={15} /> تحميل
        </a>
      </header>
      <FullPdfViewer assetId={id} title={item?.title ?? asset.original_name ?? "ملف"} pageCount={asset.page_count ?? null} initialNotes={notes} />
    </div>
  );
}
