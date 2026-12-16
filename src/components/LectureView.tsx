import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, FileText, Lock, PlayCircle } from "lucide-react";
import { Alert } from "@/components/ui";
import { VideoPlayer } from "@/components/VideoPlayer";
import { PdfViewer } from "@/components/PdfViewer";
import { Protected } from "@/components/Protect";

export interface LectureViewProps {
  item: any;
  course: any;
  lecture: any;
  section: any;
  payload: any;
  chapters: any[];
  completion: any;
  locked: boolean;
  reasons: string[];
  siblings: { id: string; title: string; type: string; done: boolean }[];
  watermark: string;
  preview?: boolean;
  courseHref: string;
  pages?: number;
}

const TYPE_LABEL: Record<string, string> = {
  video_youtube: "فيديو", video_file: "فيديو", pdf: "ملزمة PDF", image: "صورة",
  link: "رابط", announcement: "تنبيه", analysis_file: "ملف تحليل", assessment: "تقييم",
};

export function LectureView(props: LectureViewProps) {
  const { item, course, lecture, section, payload, chapters, completion, locked, reasons, siblings, watermark, preview, courseHref, pages } = props;
  const idx = siblings.findIndex((s) => s.id === item.id);
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const doneCount = siblings.filter((s) => s.done).length;
  const href = (id: string) => (preview ? `/app/teacher/preview/lecture/${id}` : `/app/student/items/${id}`);

  return (
    <div className="lec">
      <div className="lec-top">
        <nav className="crumbs" aria-label="مسار المحاضرة">
          <Link href={courseHref}>{course.title}</Link>
          <ChevronLeft size={13} />
          <span>{lecture.title}</span>
          <ChevronLeft size={13} />
          <span className="muted">{section.title}</span>
        </nav>
        <div className="lec-titlebar">
          <h1 className="lec-title">{item.title}</h1>
          <div className="lec-meta">
            <span className="pill-soft">{TYPE_LABEL[item.type] ?? "محتوى"}</span>
            {item.duration_sec ? <span className="pill-soft" dir="ltr">{Math.round(item.duration_sec / 60)} د</span> : null}
            {chapters.length ? <span className="pill-soft">{chapters.length} فصول</span> : null}
            {completion ? <span className="pill-ok"><Check size={12} /> تم تسجيل تقدمك</span> : null}
          </div>
        </div>
      </div>

      {locked ? (
        <div className="lec-lock">
          <div className="row gap-8"><Lock size={17} color="var(--accent-ink, #6a3fd6)" /><span className="strong">المحتوى ده مقفول</span></div>
          <ul className="lec-lock-list">
            {reasons.map((r, i) => <li key={i} className="small muted">{r}</li>)}
          </ul>
          <Link href={courseHref} className="btn btn-primary btn-sm">شوف شروط الفتح في الكورس</Link>
        </div>
      ) : (
        <>
          {item.type === "video_youtube" ? (
            <Protected watermark={watermark} label="الفيديو محمي">
              <VideoPlayer kind="youtube" videoId={payload.video_id} chapters={chapters} itemId={item.id} initialPosition={completion?.position_sec ?? 0} />
            </Protected>
          ) : null}
          {item.type === "video_file" ? (
            <Protected watermark={watermark} label="الفيديو محمي">
              <VideoPlayer kind="file" src={`/api/files/${item.media_asset_id}`} chapters={chapters} itemId={item.id} initialPosition={completion?.position_sec ?? 0} />
            </Protected>
          ) : null}
          {item.type === "pdf" || item.type === "analysis_file" ? (() => {
            const assetId = item.media_asset_id;
            return assetId ? (
              <Protected watermark={watermark} label="الملف محمي">
                <PdfViewer assetId={assetId} title={item.title} pages={pages ?? item.page_count ?? 0} />
              </Protected>
            ) : <Alert tone="warn">لم يتم رفع الملف بعد.</Alert>;
          })() : null}
          {item.type === "image" && item.media_asset_id ? (
            <Protected watermark={watermark} label="الصورة محمية">
              <div className="lec-plain"><img src={`/api/files/${item.media_asset_id}`} alt={item.title} /></div>
            </Protected>
          ) : null}
          {item.type === "announcement" ? (
            <div className="lec-note"><p>{payload.body ?? "لا يوجد نص."}</p></div>
          ) : null}
          {item.type === "link" ? (
            <div className="lec-note">
              <p className="small muted">رابط خارجي يفتح في تبويب جديد.</p>
              <a className="btn btn-primary btn-sm" href={payload.url} target="_blank" rel="noreferrer" style={{ marginTop: 8 }}><FileText size={15} /> فتح الرابط</a>
            </div>
          ) : null}
        </>
      )}

      <section className="lec-steps-wrap">
        <div className="lec-steps-head">
          <span className="small strong">محتوى المحاضرة</span>
          <span className="xs muted" dir="ltr">{doneCount}/{siblings.length}</span>
        </div>
        <div className="lec-steps">
          {siblings.map((s, i) => (
            <Link key={s.id} href={href(s.id)} className={`step ${s.id === item.id ? "step-now" : ""} ${s.done ? "step-done" : ""}`}>
              <span className="step-num">{s.done ? <Check size={12} /> : i + 1}</span>
              <span className="step-title">{s.title}</span>
              <span className="step-type">{s.type.startsWith("video") ? <PlayCircle size={13} /> : <FileText size={13} />}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="lec-nav">
        {prev ? <Link href={href(prev.id)} className="btn btn-outline btn-sm"><ArrowRight size={14} /> السابق</Link> : <span />}
        {next ? <Link href={href(next.id)} className="btn btn-primary btn-sm">التالي <ArrowLeft size={14} /></Link> : null}
      </div>

      <p className="xs muted lec-foot">يُسجَّل موضع المشاهدة تلقائيًا. فتح الفيديو لا يعني إكماله.</p>
    </div>
  );
}
