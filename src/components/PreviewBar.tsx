import Link from "next/link";
import { Eye, X } from "lucide-react";

export function PreviewBar({ label, exitHref }: { label: string; exitHref: string }) {
  return (
    <div className="preview-bar">
      <span className="badge"><Eye size={13} /> معاينة</span>
      <span className="grow">{label} — كده بالظبط اللي الطالب هيشوفه. التعديلات مش بتظهر للطلاب قبل النشر.</span>
      <Link href={exitHref} className="btn btn-sm" style={{ background: "rgba(255,255,255,.16)", color: "#fff" }}>
        <X size={14} /> خروج من المعاينة
      </Link>
    </div>
  );
}
