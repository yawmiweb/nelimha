"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, PictureInPicture2, Volume2, VolumeX } from "lucide-react";

/** مشغّل المنصة للملفات: تحكم كامل بهوية نلمها، RTL، ولمس على الموبايل. */
export function PlatformPlayer({
  src,
  poster,
  startAt = 0,
  onProgress,
  qualities = [],
  itemId,
}: {
  src: string;
  poster?: string;
  startAt?: number;
  onProgress?: (seconds: number, duration: number) => void;
  qualities?: { label: string; src: string }[];
  itemId?: string;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimer = useRef<number | null>(null);
  const lastTap = useRef(0);
  const lastSaved = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [quality, setQuality] = useState(qualities[0]?.src ?? src);
  const [visible, setVisible] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  const [jump, setJump] = useState<{ dir: 1 | -1; at: number } | null>(null);

  const fmt = (s: number) => {
    const t = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
  };

  // حفظ الموضع: كل ١٠ ثواني، وعلامة إكمال عند ٩٥%.
  const saveProgress = useCallback((sec: number, dur: number) => {
    if (!itemId || !dur) return;
    const now = Date.now();
    const complete = sec / dur >= 0.95;
    if (!complete && now - lastSaved.current < 10000) return;
    lastSaved.current = now;
    fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, positionSec: Math.floor(sec), complete }),
    }).catch(() => {});
  }, [itemId]);

  const wake = useCallback(() => {
    setVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused) setVisible(false);
    }, 2600);
  }, []);

  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    // رفض المتصفح للتشغيل التلقائي مش خطأ في الفيديو — بنسيب الحالة زي ما هي.
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
    wake();
  }, [wake]);

  const seekBy = useCallback((delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + delta), v.duration || 0);
    setJump({ dir: delta > 0 ? 1 : -1, at: Date.now() });
    window.setTimeout(() => setJump(null), 500);
    wake();
  }, [wake]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (startAt > 0) v.currentTime = startAt;
    const onTime = () => {
      setTime(v.currentTime);
      const b = v.buffered;
      if (b.length) setBuffered(b.end(b.length - 1));
      onProgress?.(v.currentTime, v.duration || 0);
      saveProgress(v.currentTime, v.duration || 0);
    };
    const onMeta = () => { setDuration(v.duration || 0); setLoading(false); };
    const onWait = () => setLoading(true);
    const onPlay = () => { setPlaying(true); setLoading(false); wake(); };
    const onPause = () => { setPlaying(false); setVisible(true); };
    const onErr = () => { setFailed(true); setLoading(false); };
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("waiting", onWait);
    v.addEventListener("playing", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("error", onErr);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("waiting", onWait);
      v.removeEventListener("playing", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("error", onErr);
    };
  }, [onProgress, saveProgress, startAt, wake]);

  useEffect(() => {
    const onFs = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    const v = videoRef.current;
    if (!v) return;
    if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); seekBy(-5); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); seekBy(5); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setVolume((x) => { const n = Math.min(1, x + 0.1); v.volume = n; setMuted(false); v.muted = false; return n; }); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setVolume((x) => { const n = Math.max(0, x - 0.1); v.volume = n; return n; }); }
    else if (e.key === "f") { e.preventDefault(); void toggleFull(); }
    else if (e.key === "m") { e.preventDefault(); setMuted((m) => { v.muted = !m; return !m; }); }
  };

  const toggleFull = async () => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else await el.requestFullscreen().catch(() => {});
  };

  const pip = async () => {
    const v = videoRef.current as any;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await (document as any).exitPictureInPicture();
      else await v.requestPictureInPicture();
    } catch { /* المتصفح مش بيدعم */ }
  };

  const onTouch = (e: React.TouchEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = e.changedTouches[0].clientX - rect.left;
      seekBy(x > rect.width / 2 ? 10 : -10);
      lastTap.current = 0;
    } else {
      lastTap.current = now;
      window.setTimeout(() => { if (Date.now() - lastTap.current >= 260) toggle(); }, 280);
    }
  };

  const pct = duration ? (time / duration) * 100 : 0;
  const bufPct = duration ? (buffered / duration) * 100 : 0;

  return (
    <div
      ref={wrapRef}
      className={`pp${full ? " is-full" : ""}${visible ? " is-awake" : ""}`}
      tabIndex={0}
      onKeyDown={onKey}
      onMouseMove={wake}
      onTouchStart={onTouch}
      dir="rtl"
    >
      <video
        ref={videoRef}
        className="pp-video"
        src={quality}
        poster={poster}
        playsInline
        preload="metadata"
        onClick={toggle}
        onDoubleClick={() => void toggleFull()}
      />

      {loading && !failed ? <div className="pp-center"><span className="pp-spinner" aria-label="بيحمّل" /></div> : null}
      {failed ? (
        <div className="pp-center pp-error">
          <p>الفيديو مش راضي يشتغل.</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setFailed(false); videoRef.current?.load(); }}>جرّب تاني</button>
        </div>
      ) : null}
      {jump ? <div className={`pp-jump ${jump.dir > 0 ? "pp-jump-fwd" : "pp-jump-back"}`}>{jump.dir > 0 ? "‎+10 ث" : "‎-10 ث"}</div> : null}

      <div className="pp-bar">
        <div className="pp-seek" role="slider" aria-label="موضع التشغيل" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(time)} tabIndex={0}>
          <span className="pp-seek-buffer" style={{ width: `${bufPct}%` }} />
          <span className="pp-seek-fill" style={{ width: `${pct}%` }} />
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            value={Math.floor(time)}
            onChange={(e) => { const v = videoRef.current; if (v) v.currentTime = Number(e.target.value); wake(); }}
            className="pp-range"
            aria-label="تقديم وتأخير"
          />
        </div>
        <div className="pp-controls">
          <button type="button" className="pp-btn" onClick={toggle} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button type="button" className="pp-btn" onClick={() => { const v = videoRef.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); }} aria-label={muted ? "إلغاء الكتم" : "كتم"}>
            {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume}
            onChange={(e) => { const v = videoRef.current; const n = Number(e.target.value); if (v) { v.volume = n; v.muted = n === 0; } setVolume(n); setMuted(n === 0); }}
            className="pp-vol" aria-label="الصوت"
          />
          <span className="pp-time"><span className="num-ltr"><span>{fmt(time)}</span><span aria-hidden>/</span><span>{fmt(duration)}</span></span></span>
          <span className="pp-spacer" />
          {qualities.length > 1 ? (
            <select className="pp-select" value={quality} onChange={(e) => setQuality(e.target.value)} aria-label="الجودة">
              {qualities.map((q) => <option key={q.src} value={q.src}>{q.label}</option>)}
            </select>
          ) : null}
          <select className="pp-select" value={rate} onChange={(e) => { const r = Number(e.target.value); setRate(r); if (videoRef.current) videoRef.current.playbackRate = r; }} aria-label="سرعة التشغيل">
            {[0.75, 1, 1.25, 1.5, 2].map((r) => <option key={r} value={r}>{r}×</option>)}
          </select>
          <button type="button" className="pp-btn" onClick={pip} aria-label="صورة داخل صورة"><PictureInPicture2 size={17} /></button>
          <button type="button" className="pp-btn" onClick={toggleFull} aria-label={full ? "خروج من ملء الشاشة" : "ملء الشاشة"}>
            {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>
    </div>
  );
}
