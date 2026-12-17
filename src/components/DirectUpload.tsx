"use client";
import { useRef, useState } from "react";

function arDigits(s: string) {
  return s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

/**
 * رفع مباشر للمستضيف (S3-compatible) من غير ما الملف يعدّي على سيرفرنا:
 * بنجيب رابط موقّع، وبعدين PUT من المتصفح مع نسبة تقدّم، والرابط الناتج
 * بيتخزن في نفس حقل الرابط اللي العنصر بيقراه.
 */
export function DirectUpload({
  name = "url", label = "ارفع الملف", accept = "video/mp4,video/webm,application/pdf,image/*",
}: { name?: string; label?: string; accept?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const start = async (file: File) => {
    setStatus("uploading"); setPct(0); setMsg(null); setFileName(file.name);
    try {
      const res = await fetch("/api/uploads/presign", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, type: file.type || "application/octet-stream" }),
      });
      const data = await res.json();
      if (!res.ok || !data.uploadUrl) throw new Error(data.error ?? "مش قادر أجهّز الرفع.");
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", data.uploadUrl, true);
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
        xhr.upload.onprogress = (e) => { if (e.lengthComputable) setPct(Math.round((e.loaded / e.total) * 100)); };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`الرفع فشل (${xhr.status}).`)));
        xhr.onerror = () => reject(new Error("الشبكة قطعت الرفع. جرّب تاني."));
        xhr.send(file);
      });
      setUrl(data.publicUrl); setStatus("done"); setPct(100);
    } catch (e: any) {
      setStatus("error"); setMsg(String(e?.message ?? "الرفع فشل."));
    }
  };

  return (
    <span className="directup">
      <input type="hidden" name={name} value={url} />
      <input
        ref={input} type="file" accept={accept} style={{ display: "none" }}
        onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void start(f); }}
      />
      <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()} disabled={status === "uploading"}>
        {status === "uploading" ? `بيرفع… ${arDigits(String(pct))}٪` : label}
      </button>
      {status === "uploading" ? (
        <span className="directup-bar" aria-hidden><span style={{ width: `${pct}%` }} /></span>
      ) : null}
      {status === "done" ? <span className="filepick-name has-file">تم الرفع ✓ {fileName}</span> : null}
      {status === "error" ? <span className="filepick-error" role="alert">{msg}</span> : null}
    </span>
  );
}
