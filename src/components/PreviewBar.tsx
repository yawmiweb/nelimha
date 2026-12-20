import Link from "next/link";
import { Eye, X } from "@/components/icons";

export function PreviewBar({ label, exitHref }: { label: string; exitHref: string }) {
  return (
    <div className="preview-bar">
      <p className="preview-bar-text">
        <span className="badge"><Eye size={13} /> معاينة</span>
        {" "}
        {label}، كده بالظبط اللي الطالب هيشوفه. التعديلات مش بتظهر للطلاب قبل النشر.
      </p>
      <div className="preview-bar-actions">
        <Link href={exitHref} className="btn btn-sm" style={{ background: "rgba(255,255,255,.16)", color: "#fff" }}>
          <X size={14} /> خروج من المعاينة
        </Link>
      </div>
    </div>
  );
}
