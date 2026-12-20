import { ExternalLink, FileText } from "@/components/icons";
import { countN } from "@/lib/format";

export function PdfViewer({ assetId, title, pages }: { assetId: string; title: string; pages?: number | null }) {
  return (
    <div className="card">
      <div className="card-head">
        <span className="row gap-8"><FileText size={16} /> <span className="strong small">{title}</span></span>
        <a href={`/api/files/${assetId}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
          <ExternalLink size={14} /> فتح في تبويب
        </a>
      </div>
      <div style={{ background: "var(--surface-2)" }}>
        <iframe src={`/api/files/${assetId}#view=FitH`} title={title} style={{ width: "100%", height: "70vh", border: 0 }} />
      </div>
      <div className="card-body row between">
        <span className="xs muted">{pages ? countN(pages, "page") : "ملف PDF"}</span>
        <span className="xs muted">استخدم أدوات العارض للتكبير والتنقل بين الصفحات.</span>
      </div>
    </div>
  );
}
