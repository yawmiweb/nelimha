import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Columns2, Download, FileText, Lock } from "@/components/icons";
import { Alert } from "@/components/ui";
import { WatchPlayer } from "@/components/WatchPlayer";
import { PlatformPlayer } from "@/components/PlatformPlayer";
import { PdfBlock } from "@/components/PdfBlock";
import { detectSource } from "@/lib/playerSource";
import { PdfViewer } from "@/components/PdfViewer";
import { NodeRows } from "@/components/NodeRows";
import { Protected } from "@/components/Protect";
import type { LNode } from "@/lib/nodes";

export type NavItem = { id: string; title: string; href: string };

export interface LectureViewProps {
  item: any;
  course: any;
  lecture: any;
  lectureNumber: number;
  section: any;
  payload: any;
  chapters: any[];
  completion: any;
  locked: boolean;
  reasons: string[];
  prev: NavItem | null;
  next: NavItem | null;
  tree: LNode[];
  doneCount: number;
  totalCount: number;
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
  const {
    item, course, lecture, lectureNumber, payload, chapters, completion, locked, reasons,
    prev, next, tree, doneCount, totalCount, watermark, preview, courseHref, pages,
  } = props;
  const href = (id: string) => (preview ? `/app/teacher/preview/lecture/${id}` : `/app/student/items/${id}`);
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  const ar = (n: number) => String(n).replace(/[0-9]/g, (d) => "0123456789"[Number(d)]);

  return (
    <div className="lec">
      {/* باب الخروج من المحاضرة هو الـbreadcrumb نفسه، زرار كبير تاني فوق المشغّل
          كان بيكرر نفس المسار ويدفع الفيديو لتحت. */}
      <nav className="crumbs" aria-label="مسار المحاضرة">
        <Link href={courseHref}>{course.title}</Link>
        <ChevronLeft size={13} />
        <span>{lecture.title}</span>
      </nav>

      <header className="lec-head">
        <div className="lec-head-main">
          <span className="lec-kicker">المحاضرة {ar(lectureNumber)}</span>
          <h1 className="lec-title">{lecture.title}</h1>
          <div className="lec-meta">
            {completion ? <span className="pill-ok"><Check size={12} /> تم تسجيل تقدمك</span> : <span className="pill-soft">{TYPE_LABEL[item.type] ?? "محتوى"}</span>}
            {doneCount && totalCount ? <span className="pill-soft">خلصت {ar(doneCount)} من {ar(totalCount)}</span> : null}
          </div>
        </div>
      </header>

      {locked ? (
        <div className="lec-lock">
          <div className="row gap-8"><Lock size={17} color="#6a3fd6" /><span className="strong">المحتوى ده مقفول</span></div>
          <ul className="lec-lock-list">
            {reasons.map((r, i) => <li key={i} className="small muted">{r}</li>)}
          </ul>
          <Link href={courseHref} className="btn btn-primary btn-sm">شوف شروط الفتح في الكورس</Link>
        </div>
      ) : (
        <div className="lec-stage lec-stage-card">
          <div className="lec-stage-top">
            <span className="lec-stage-title">{item.title}</span>
            <span className="lec-stage-tags">
              <span className="pill-soft">{TYPE_LABEL[item.type] ?? "محتوى"}</span>
              {item.duration_sec ? <span className="pill-soft">{Math.round(Number(item.duration_sec) / 60)} دقيقة</span> : null}
            </span>
          </div>
          {item.type === "video_youtube" ? (
            <Protected watermark="" label="الفيديو محمي" note={false}>
              <PlatformPlayer
                source={payload.video_id ? { kind: "youtube", videoId: String(payload.video_id) } : detectSource({ url: payload.url })}
                title={item.title}
                startAt={completion?.position_sec ?? 0}
                chapters={chapters.map((c: any) => ({ title: String(c.title), startSec: Number(c.start_sec) }))}
                courseId={course.id}
                nodeId={item.id}
                durationHint={Number(item.duration_sec ?? 0) || 0}
                skin={(course.player_skin as any) ?? "default"}
                layout={((course as any).player_layout as any) ?? "clean"}
              />
            </Protected>
          ) : null}
          {item.type === "video_file" ? (
            <Protected watermark="" label="الفيديو محمي" note={false}>
              <PlatformPlayer
                source={detectSource({ url: payload.url ? String(payload.url) : null, fileSrc: item.media_asset_id ? `/api/files/${item.media_asset_id}` : null })}
                title={item.title}
                startAt={completion?.position_sec ?? 0}
                chapters={chapters.map((c: any) => ({ title: String(c.title), startSec: Number(c.start_sec) }))}
                courseId={course.id}
                nodeId={item.id}
                durationHint={Number(item.duration_sec ?? 0) || 0}
                skin={(course.player_skin as any) ?? "default"}
                layout={((course as any).player_layout as any) ?? "clean"}
              />
            </Protected>
          ) : null}
          {item.type === "pdf" || item.type === "analysis_file" ? (() => {
            const assetId = item.media_asset_id;
            return assetId ? (
              <Protected watermark={watermark} label="الملف محمي">
                <PdfBlock assetId={assetId} title={item.title} pageCount={pages ?? item.page_count ?? 0} />
                <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
                  <a className="btn btn-outline btn-sm" href={`/api/files/${assetId}?download=1`} download>
                    <Download size={15} /> تحميل الملف
                  </a>
                </div>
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
        </div>
      )}

      {item.type === "video_youtube" || item.type === "video_file" || item.type === "pdf" || item.type === "analysis_file" ? (
        <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
          <Link className="btn btn-outline btn-sm" href={`/app/student/courses/${course.id}/split?a=${item.id}`}>
            <Columns2 size={15} /> افتح الشاشة المقسومة مع ملف أو فيديو تاني
          </Link>
        </div>
      ) : null}

      {tree.length ? (
        <section className="lec-map" aria-label="محتويات المحاضرة">
          <div className="lec-map-head">
            <div className="lec-map-title">
              <span className="lec-map-kicker">جوّه المحاضرة</span>
              <h2>المحتوى</h2>
            </div>
            <div className="lec-map-progress">
              <span className="lec-map-count">خلصت {ar(doneCount)} من {ar(totalCount)}</span>
              <span className="lec-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
            </div>
          </div>
          <NodeRows nodes={tree} currentId={item.id} />
        </section>
      ) : null}

      <nav className="lec-nav" aria-label="التنقل بين المحتوى">
        {prev ? (
          <Link href={prev.href} className="lec-nav-btn is-prev">
            <ArrowRight size={15} />
            <span className="lec-nav-text"><span className="lec-nav-kicker">السابق</span><span className="lec-nav-title">{prev.title}</span></span>
          </Link>
        ) : <span className="lec-nav-gap" />}
        {next ? (
          <Link href={next.href} className="lec-nav-btn is-next">
            <span className="lec-nav-text"><span className="lec-nav-kicker">التالي</span><span className="lec-nav-title">{next.title}</span></span>
            <ArrowLeft size={15} />
          </Link>
        ) : null}
      </nav>

      <p className="xs muted lec-foot">يُسجَّل موضع المشاهدة تلقائيًا. فتح الفيديو لا يعني إكماله.</p>
    </div>
  );
}
