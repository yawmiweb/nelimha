"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { ImagePlus, Mic, Send, Square, X } from "@/components/icons";

/**
 * مربع كتابة المحادثة: نص + صور + تسجيل صوت من الميكروفون.
 * التسجيل بيتحول ملف وبيتبعت مع نفس الفورم (نفس اسم الحقل attachments)،
 * فالسيرفر بيستقبله زي أي مرفق تاني.
 */
export function ChatComposer({
  action, ticketId, placeholder = "اكتب رسالتك…", seed = "",
}: {
  action: (fd: FormData) => void | Promise<void>;
  ticketId: string;
  placeholder?: string;
  /** نص بيبدأ بيه المربع، زي سؤال شائع الطالب ضغط عليه «ابعت كرسالة». */
  seed?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (next.length >= 3) break;
      if (f.size === 0) continue;
      if (f.size > 25 * 1024 * 1024) { setError("الملف أكبر من 25 ميجابايت."); continue; }
      next.push(f);
    }
    setFiles(next);
  }

  async function startRecording() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        chunks.current = [];
        if (blob.size > 1200) {
          const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type || "audio/webm" });
          setFiles((prev) => [...prev, file].slice(0, 3));
        }
        setRecording(false);
        if (timer.current) clearInterval(timer.current);
        setSecs(0);
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      setSecs(0);
      timer.current = setInterval(() => setSecs((s) => s + 1), 1000);
    } catch {
      setError("المتصفح مش سامح بالميكروفون. اسمح بالوصول للصوت وجرب تاني.");
      setRecording(false);
    }
  }

  function stopRecording() {
    recorder.current?.stop();
  }

  function onSubmit() {
    if (!fileRef.current) return;
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    fileRef.current.files = dt.files;
    setTimeout(() => setFiles([]), 0);
  }

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={onSubmit}
      className="chat-composer"
      encType="multipart/form-data"
    >
      <input type="hidden" name="ticketId" value={ticketId} />
      {files.length > 0 ? (
        <div className="chat-files">
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="chat-file-chip">
              {f.type.startsWith("audio/") ? <Mic size={13} /> : <ImagePlus size={13} />}
              <span>{f.type.startsWith("audio/") ? "تسجيل صوتي" : f.name.slice(0, 24)}</span>
              <button type="button" className="chat-file-x" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="شيل المرفق">
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="chat-input-row">
        <textarea className="textarea chat-textarea" name="body" rows={2} placeholder={placeholder} defaultValue={seed} />
        <div className="chat-tools">
          <input
            ref={fileRef}
            type="file"
            name="attachments"
            accept="image/*"
            multiple
            className="sr-only"
            aria-label="إرفاق صورة"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
          />
          <button type="button" className="chat-tool" onClick={() => fileRef.current?.click()} title="صورة" aria-label="إرفاق صورة">
            <ImagePlus size={18} />
          </button>
          {recording ? (
            <button type="button" className="chat-tool recording" onClick={stopRecording} title="إيقاف التسجيل" aria-label="إيقاف التسجيل">
              <Square size={16} />
              <span className="chat-rec-secs">{secs}</span>
            </button>
          ) : (
            <button type="button" className="chat-tool" onClick={startRecording} title="تسجيل صوتي" aria-label="تسجيل صوتي">
              <Mic size={18} />
            </button>
          )}
          <SendButton recording={recording} />
        </div>
      </div>
      {error ? <p className="xs chat-error">{error}</p> : null}
    </form>
  );
}

function SendButton({ recording }: { recording: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-sm chat-send" disabled={pending || recording}>
      {pending ? "بيتبعت…" : "إرسال"}
      {pending ? null : <Send size={15} />}
    </button>
  );
}
