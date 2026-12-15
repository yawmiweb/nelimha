import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, FileText, Lock } from "lucide-react";
import { Alert, PageHead } from "@/components/ui";
import { canAccessCourseContent, coursePermissions, getAsset, getCourseRow, requireUser } from "@/lib/access";
import { buildAccessContext, evaluateRule, getRule } from "@/lib/content";
import { all, get } from "@/lib/db";
import { VideoPlayer } from "@/components/VideoPlayer";
import { PdfViewer } from "@/components/PdfViewer";

export default async function StudentItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/student/items/${id}`);
  const item = get<any>(`SELECT * FROM content_items WHERE id = ?`, id);
  if (!item) notFound();
  const section = get<any>(`SELECT * FROM lecture_sections WHERE id = ?`, item.section_id);
  const lecture = get<any>(`SELECT * FROM lectures WHERE id = ?`, section.lecture_id);
  const unit = get<any>(`SELECT * FROM course_units WHERE id = ?`, lecture.unit_id);
  const course = getCourseRow(unit.course_id);
  if (!course) notFound();
  if (coursePermissions(user, course).canManage) redirect(`/app/teacher/courses/${course.id}`);
  if (!canAccessCourseContent(user, course)) redirect(`/app/student/subscribe/${course.id}`);
  if (item.type === "assessment" && item.assessment_id) redirect(`/app/student/assessments/${item.assessment_id}`);

  const ctx = buildAccessContext(user.id, course.id);
  const rule = getRule(item.unlock_rule_id ?? section.unlock_rule_id);
  const res = evaluateRule(rule, ctx, item.unlock_rule_id ? "item" : "section", item.unlock_rule_id ? item.id : section.id);
  const payload = (() => { try { return JSON.parse(item.payload_json); } catch { return {}; } })();
  const chapters = all<any>(`SELECT * FROM video_chapters WHERE content_item_id = ? ORDER BY position`, item.id);
  const completion = get<any>(`SELECT * FROM content_completions WHERE user_id = ? AND content_item_id = ?`, user.id, item.id);

  return (
    <div className="page">
      <PageHead
        title={item.title}
        sub={`${course.title} · ${lecture.title} · ${section.title}`}
        actions={<Link href={`/app/student/courses/${course.id}`} className="btn btn-outline btn-sm"><ArrowRight size={15} /> الكورس</Link>}
      />
      {res.locked ? (
        <div className="card card-pad">
          <div className="row gap-8"><Lock size={18} color="var(--accent)" /><h3>هذا المحتوى مقفول</h3></div>
          <ul className="stack gap-6" style={{ marginTop: 10, paddingInlineStart: 18 }}>
            {res.reasons.map((r, i) => <li key={i} className="small muted">{r}</li>)}
          </ul>
          <Link href={`/app/student/courses/${course.id}`} className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>رجوع للكورس</Link>
        </div>
      ) : (
        <div className="stack gap-16">
          {item.type === "video_youtube" ? (
            <VideoPlayer kind="youtube" videoId={payload.video_id} chapters={chapters} itemId={item.id} initialPosition={completion?.position_sec ?? 0} />
          ) : null}
          {item.type === "video_file" ? (
            <VideoPlayer kind="file" src={`/api/files/${item.media_asset_id}`} chapters={chapters} itemId={item.id} initialPosition={completion?.position_sec ?? 0} />
          ) : null}
          {item.type === "pdf" || item.type === "analysis_file" ? (() => {
            const asset = item.media_asset_id ? getAsset(item.media_asset_id) : null;
            return asset ? <PdfViewer assetId={asset.id} title={item.title} pages={asset.page_count} /> : <Alert tone="warn">لم يتم رفع الملف بعد.</Alert>;
          })() : null}
          {item.type === "image" ? (() => {
            const asset = item.media_asset_id ? getAsset(item.media_asset_id) : null;
            return asset ? (
              <div className="card"><img src={`/api/files/${asset.id}`} alt={item.title} style={{ width: "100%", display: "block", borderRadius: 18 }} /></div>
            ) : <Alert tone="warn">لم يتم رفع الصورة.</Alert>;
          })() : null}
          {item.type === "announcement" ? (
            <div className="card card-pad"><p style={{ lineHeight: 2 }}>{payload.body ?? "لا يوجد نص."}</p></div>
          ) : null}
          {item.type === "link" ? (
            <div className="card card-pad">
              <p className="small muted">رابط خارجي يفتح في تبويب جديد.</p>
              <a className="btn btn-primary" href={payload.url} target="_blank" rel="noreferrer" style={{ marginTop: 10 }}><FileText size={16} /> فتح الرابط</a>
            </div>
          ) : null}
          <div className="card card-pad">
            <div className="row between wrap gap-8">
              <span className="small muted">{completion ? "سُجّل تقدمك في هذا العنصر" : "لم يُسجَّل تقدم بعد"}</span>
              <Link href={`/app/student/courses/${course.id}`} className="btn btn-ghost btn-sm">الرجوع لترتيب المحاضرات</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
