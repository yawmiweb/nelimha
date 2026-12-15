import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, Lock, PlayCircle } from "lucide-react";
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

  return (
    <div className="stack gap-16">
      <div className="lecture-hero">
        <div className="row gap-8 wrap" style={{ opacity: .92 }}>
          <span className="badge" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }}>{TYPE_LABEL[item.type] ?? "محتوى"}</span>
          <span className="small">{course.title}</span>
          <span className="xs" style={{ opacity: .75 }}>· {lecture.title} · {section.title}</span>
        </div>
        <h1 style={{ marginTop: 10 }}>{item.title}</h1>
        <div className="row gap-8 wrap" style={{ marginTop: 14 }}>
          <Link href={courseHref} className="btn btn-sm" style={{ background: "#fff", color: "var(--role, var(--primary))" }}>
            <ArrowRight size={15} /> رجوع للكورس
          </Link>
          {completion ? <span className="badge" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }}><CheckCircle2 size={13} /> تم تسجيل تقدمك</span> : null}
          {item.duration_sec ? <span className="badge" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }}>{Math.round(item.duration_sec / 60)} دقيقة</span> : null}
        </div>
      </div>

      <div className="grid-lecture">
        <div className="stack gap-12">
          {locked ? (
            <div className="card card-pad">
              <div className="row gap-8"><Lock size={18} color="var(--accent)" /><h3>المحتوى ده مقفول</h3></div>
              <ul className="stack gap-6" style={{ marginTop: 10, paddingInlineStart: 18 }}>
                {reasons.map((r, i) => <li key={i} className="small muted">{r}</li>)}
              </ul>
              <Link href={courseHref} className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>شوف شروط الفتح في الكورس</Link>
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
                  <div className="card"><img src={`/api/files/${item.media_asset_id}`} alt={item.title} style={{ width: "100%", display: "block", borderRadius: 18 }} /></div>
                </Protected>
              ) : null}
              {item.type === "announcement" ? (
                <div className="card card-pad"><p style={{ lineHeight: 2 }}>{payload.body ?? "لا يوجد نص."}</p></div>
              ) : null}
              {item.type === "link" ? (
                <div className="card card-pad">
                  <p className="small muted">رابط خارجي يفتح في تبويب جديد.</p>
                  <a className="btn btn-primary" href={payload.url} target="_blank" rel="noreferrer" style={{ marginTop: 10 }}><FileText size={16} /> فتح الرابط</a>
                </div>
              ) : null}
            </>
          )}

          <div className="row between wrap gap-8">
            {prev ? <Link href={preview ? `/app/teacher/preview/lecture/${prev.id}` : `/app/student/items/${prev.id}`} className="btn btn-outline"><ArrowRight size={15} /> {prev.title}</Link> : <span />}
            {next ? <Link href={preview ? `/app/teacher/preview/lecture/${next.id}` : `/app/student/items/${next.id}`} className="btn btn-primary">{next.title} <ArrowLeft size={15} /></Link> : null}
          </div>
        </div>

        <aside className="card" style={{ alignSelf: "start" }}>
          <div className="card-head"><h3 style={{ fontSize: "1rem" }}>محتوى المحاضرة</h3></div>
          <div className="card-body stack gap-4">
            {siblings.map((s, i) => (
              <Link
                key={s.id}
                href={preview ? `/app/teacher/preview/lecture/${s.id}` : `/app/student/items/${s.id}`}
                className={`lesson-row ${s.id === item.id ? "current" : ""} ${s.done ? "done" : ""}`}
              >
                <span className="lesson-num">{s.done ? <CheckCircle2 size={14} /> : i + 1}</span>
                <span className="small strong grow" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                {s.type.startsWith("video") ? <PlayCircle size={15} className="muted" /> : <FileText size={15} className="muted" />}
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
