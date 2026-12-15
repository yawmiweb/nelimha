"use client";
import { useEffect, useRef, useState } from "react";
import { PlayCircle } from "lucide-react";

export interface Chapter { id: string; title: string; start_sec: number; end_sec: number | null }

function fmt(sec: number) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VideoPlayer({ kind, videoId, src, chapters, itemId, initialPosition = 0 }: {
  kind: "youtube" | "file"; videoId?: string; src?: string; chapters: Chapter[]; itemId: string; initialPosition?: number;
}) {
  const [start, setStart] = useState(Math.floor(initialPosition));
  const [active, setActive] = useState(0);
  const lastSaved = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const save = (pos: number, complete = false) => {
    const now = Date.now();
    if (!complete && now - lastSaved.current < 10000) return;
    lastSaved.current = now;
    fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, positionSec: Math.floor(pos), complete }),
    }).catch(() => {});
  };

  useEffect(() => {
    if (kind === "youtube") save(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="stack gap-12">
      <div style={{ position: "relative", paddingTop: "56.25%", background: "#000", borderRadius: 16, overflow: "hidden" }}>
        {kind === "youtube" ? (
          <iframe
            key={start}
            src={`https://www.youtube-nocookie.com/embed/${videoId}?start=${start}&autoplay=0&rel=0&modestbranding=1`}
            title="فيديو المحاضرة"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          />
        ) : (
          <video
            ref={videoRef}
            src={src}
            controls
            playsInline
            preload="metadata"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            onTimeUpdate={(e) => save((e.target as HTMLVideoElement).currentTime)}
            onEnded={(e) => save((e.target as HTMLVideoElement).duration, true)}
          />
        )}
      </div>
      {chapters.length > 0 ? (
        <div className="card">
          <div className="card-head"><h3 style={{ fontSize: ".95rem" }}>فصول الفيديو</h3><span className="xs muted">{chapters.length} فصول</span></div>
          <div className="card-body stack gap-6">
            {chapters.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className={`row between gap-8 option-btn ${i === active ? "selected" : ""}`}
                style={{ padding: "8px 12px", minHeight: 40 }}
                onClick={() => {
                  setActive(i);
                  if (kind === "youtube") setStart(c.start_sec);
                  else if (videoRef.current) { videoRef.current.currentTime = c.start_sec; videoRef.current.play(); }
                  save(c.start_sec);
                }}
              >
                <span className="row gap-8"><PlayCircle size={15} /> <span className="small">{c.title}</span></span>
                <span className="xs mono muted">{fmt(c.start_sec)}{c.end_sec ? ` – ${fmt(c.end_sec)}` : ""}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <p className="xs muted">يُسجَّل موضع المشاهدة تلقائيًا. فتح الفيديو لا يعني إكماله.</p>
    </div>
  );
}
