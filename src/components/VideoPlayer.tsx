"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Pause, Play, Volume2, VolumeX } from "@/components/icons";

export interface Chapter { id: string; title: string; start_sec: number; end_sec: number | null }

function fmt(sec: number) {
  const total = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return h ? `${h}:${mm}:${String(s).padStart(2, "0")}` : `${mm}:${String(s).padStart(2, "0")}`;
}

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: (() => void) | undefined }
}

let ytPromise: Promise<any> | null = null;
function loadYT(): Promise<any> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytPromise) return ytPromise;
  ytPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(window.YT); };
    if (!document.getElementById("yt-iframe-api")) {
      const s = document.createElement("script");
      s.id = "yt-iframe-api";
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
  return ytPromise;
}

export function VideoPlayer({ kind, videoId, src, chapters, itemId, initialPosition = 0 }: {
  kind: "youtube" | "file"; videoId?: string; src?: string; chapters: Chapter[]; itemId: string; initialPosition?: number;
}) {
  const [current, setCurrent] = useState(Math.max(0, Math.floor(initialPosition)));
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<any>(null);
  const lastSaved = useRef(0);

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
    if (kind !== "youtube" || !videoId) return;
    let dead = false;
    let timer: any = null;
    loadYT().then((YT) => {
      if (dead || !YT || !mountRef.current) return;
      playerRef.current = new YT.Player(mountRef.current, {
        videoId,
        playerVars: {
          start: Math.floor(initialPosition), controls: 0, rel: 0, modestbranding: 1,
          playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0,
        },
        events: {
          onReady: (e: any) => {
            const d = e.target.getDuration() || 0;
            setDuration(d);
            if (initialPosition > 0) e.target.seekTo(Math.floor(initialPosition), true);
          },
          onStateChange: (e: any) => {
            const p = playerRef.current;
            setPlaying(e.data === 1);
            if (e.data === 0) save(p.getDuration(), true);
            else if (e.data === 2 || e.data === 5) save(p.getCurrentTime());
          },
        },
      });
      timer = setInterval(() => {
        const p = playerRef.current;
        if (p && typeof p.getCurrentTime === "function") {
          const t = p.getCurrentTime() || 0;
          setCurrent(t);
          setDuration((d) => d || p.getDuration() || 0);
          if (p.getPlayerState && p.getPlayerState() === 1) save(t);
        }
      }, 500);
    });
    return () => { dead = true; if (timer) clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, videoId]);

  useEffect(() => {
    if (kind !== "youtube") save(initialPosition);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = () => {
    if (kind === "youtube") {
      const p = playerRef.current;
      if (!p || typeof p.playVideo !== "function") return;
      if (playing) p.pauseVideo(); else p.playVideo();
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  };

  const seek = (sec: number) => {
    setCurrent(sec);
    if (kind === "youtube") {
      const p = playerRef.current;
      if (p && typeof p.seekTo === "function") { p.seekTo(sec, true); p.playVideo(); }
    } else if (videoRef.current) {
      videoRef.current.currentTime = sec;
      videoRef.current.play().catch(() => {});
    }
    save(sec);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (kind === "youtube") {
      const p = playerRef.current;
      if (!p) return;
      if (next) p.mute(); else p.unMute();
    } else if (videoRef.current) {
      videoRef.current.muted = next;
    }
  };

  const fullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  };

  const segments = useMemo(() => {
    const total = duration || 1;
    const list = chapters.length
      ? chapters.map((c, i) => ({
          id: c.id,
          title: c.title,
          start: Math.max(0, c.start_sec),
          end: Math.max(c.start_sec + 1, c.end_sec ?? (chapters[i + 1]?.start_sec ?? total)),
        }))
      : [{ id: "all", title: "المحاضرة كاملة", start: 0, end: total }];
    return list.map((s) => ({
      ...s,
      grow: Math.max(0.08, (s.end - s.start) / total),
      pct: Math.min(100, Math.max(0, ((current - s.start) / Math.max(1, s.end - s.start)) * 100)),
    }));
  }, [chapters, duration, current]);

  return (
    <div className="vplayer" ref={shellRef}>
      <div className="vplayer-stage" onClick={toggle} role="presentation">
        {kind === "youtube" ? (
          <div className="vplayer-mount" style={{ opacity: playing ? 1 : 0, transition: "opacity .2s ease" }}><div ref={mountRef} /></div>
        ) : (
          <video
            ref={videoRef}
            src={src}
            playsInline
            preload="metadata"
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              setCurrent(v.currentTime);
              save(v.currentTime);
            }}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={(e) => { setPlaying(false); save(e.currentTarget.duration, true); }}
          />
        )}
        {!playing ? <span className="vplayer-veil" aria-hidden /> : null}
        {!playing ? (
          <button type="button" className="vplayer-big" onClick={(e) => { e.stopPropagation(); toggle(); }} aria-label="تشغيل">
            <Play size={24} fill="currentColor" />
          </button>
        ) : null}
      </div>

      <div className="vplayer-chrome">
        <div className="vbar" role="group" aria-label="فصول الفيديو">
          {segments.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`vseg ${current >= s.end ? "vseg-done" : ""} ${current >= s.start && current < s.end ? "vseg-now" : ""}`}
              style={{ flexGrow: s.grow, flexBasis: 0 }}
              onClick={() => seek(s.start)}
              title={`${s.title}, ${fmt(s.start)}`}
            >
              <span className="vseg-track"><span className="vseg-fill" style={{ width: `${s.pct}%` }} /></span>
              <span className="vseg-text">
                <span className="vseg-name">{i + 1}. {s.title}</span>
                <span className="vseg-time" dir="ltr">{fmt(s.start)}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="vctrls">
          <button type="button" className="vbtn" onClick={toggle} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>
            {playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
          </button>
          <span className="vtime" dir="ltr"><span className="num-ltr"><span>{fmt(current)}</span><span aria-hidden>/</span><span>{fmt(duration)}</span></span></span>
          <span className="grow" />
          <button type="button" className="vbtn" onClick={toggleMute} aria-label={muted ? "إلغاء الكتم" : "كتم"}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button type="button" className="vbtn" onClick={fullscreen} aria-label="شاشة كاملة">
            <Maximize2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
