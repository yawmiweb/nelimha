"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { saveNodePositionAction } from "@/app/app/student/actions";

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void }
}

function arDigits(s: string) {
  return s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}
function clock(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return arDigits(`${m}:${String(r).padStart(2, "0")}`);
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function WatchPlayer({
  youtubeId, src, title, start, courseId, nodeId, autoplay = false,
}: { youtubeId?: string | null; src?: string | null; title: string; start: number; courseId: string; nodeId: string; autoplay?: boolean }) {
  const host = useRef<HTMLDivElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const frame = useRef<HTMLDivElement | null>(null);
  const player = useRef<any>(null);
  const last = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(start || 0);
  const [dur, setDur] = useState(0);
  const [muted, setMuted] = useState(autoplay);
  const [speed, setSpeed] = useState(1);
  const [ready, setReady] = useState(false);

  const save = useCallback((seconds: number) => {
    const s = Math.max(0, Math.floor(seconds));
    if (!s || Math.abs(s - last.current) < 5) return;
    last.current = s;
    try { void saveNodePositionAction(courseId, nodeId, s); } catch {}
  }, [courseId, nodeId]);

  // يوتيوب: بنشيل كل كنترولاته وبنرسم بتاعتنا
  useEffect(() => {
    if (!youtubeId || !host.current) return;
    let timer: any = null;
    const boot = () => {
      player.current = new window.YT.Player(host.current, {
        videoId: youtubeId,
        playerVars: {
          controls: 0, modestbranding: 1, rel: 0, iv_load_policy: 3, disablekb: 1, fs: 0,
          playsinline: 1, autoplay: autoplay ? 1 : 0, mute: autoplay ? 1 : 0,
          start: Math.max(0, Math.floor(start)),
        },
        events: {
          onReady: (e: any) => {
            setReady(true);
            setDur(e.target.getDuration?.() ?? 0);
            if (start > 2) e.target.seekTo(start, true);
          },
          onStateChange: (e: any) => {
            const s = e.target.getPlayerState?.();
            setPlaying(s === 1);
            if (s === 1) setDur(e.target.getDuration?.() ?? 0);
            if (s === 0) save(e.target.getDuration?.() ?? 0);
          },
        },
      });
      timer = setInterval(() => {
        const p = player.current;
        if (!p?.getCurrentTime) return;
        const t = p.getCurrentTime();
        setTime(t);
        if (p.getPlayerState?.() === 1) save(t);
      }, 1000);
    };
    if (window.YT?.Player) boot();
    else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); boot(); };
      if (!document.getElementById("yt-iframe-api")) {
        const s = document.createElement("script");
        s.id = "yt-iframe-api";
        s.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(s);
      }
    }
    return () => { if (timer) clearInterval(timer); try { player.current?.destroy?.(); } catch {} player.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  // التعتيم لما الصفحة تتخفي: بنوقف التشغيل من الـ API بدل ما نغطي الـ iframe
  useEffect(() => {
    const stop = () => {
      try { player.current?.pauseVideo?.(); } catch {}
      try { video.current?.pause(); } catch {}
    };
    window.addEventListener("nelimha:pauseall", stop);
    return () => window.removeEventListener("nelimha:pauseall", stop);
  }, []);

  const toggle = () => {
    const p = player.current;
    if (p) { playing ? p.pauseVideo() : p.playVideo(); return; }
    const v = video.current;
    if (v) { v.paused ? void v.play() : v.pause(); }
  };
  const seekTo = (sec: number) => {
    const p = player.current;
    if (p?.seekTo) { p.seekTo(sec, true); setTime(sec); return; }
    if (video.current) video.current.currentTime = sec;
  };
  const seekBy = (d: number) => seekTo(Math.max(0, Math.min(dur || time + d, time + d)));
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    const p = player.current;
    if (p) { next ? p.mute?.() : p.unMute?.(); return; }
    if (video.current) video.current.muted = next;
  };
  const changeSpeed = (s: number) => {
    setSpeed(s);
    const p = player.current;
    if (p?.setPlaybackRate) { p.setPlaybackRate(s); return; }
    if (video.current) video.current.playbackRate = s;
  };
  const full = () => {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  const progress = dur ? Math.min(100, (time / dur) * 100) : 0;

  const chrome = (
    <div className="wp-bar">
      <div className="wp-group">
        <button type="button" className="wp-btn" onClick={() => seekBy(-10)} aria-label="رجوع ١٠ ثواني"><RotateCcw size={16} aria-hidden /></button>
        <button type="button" className="wp-btn wp-play" onClick={toggle} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>
          {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
        </button>
        <button type="button" className="wp-btn" onClick={() => seekBy(10)} aria-label="تقديم ١٠ ثواني"><RotateCw size={16} aria-hidden /></button>
      </div>
      <input
        className="wp-range" type="range" min={0} max={Math.max(1, Math.floor(dur))} value={Math.floor(time)}
        onChange={(e) => seekTo(Number(e.target.value))} aria-label="شريط التقدم"
        style={{ background: `linear-gradient(to left, var(--accent) ${progress}%, rgba(255,255,255,.28) ${progress}%)` }}
      />
      <span className="wp-time"><span className="wp-now">{clock(time)}</span> / {clock(dur)}</span>
      <button type="button" className="wp-btn" onClick={toggleMute} aria-label={muted ? "إلغاء الكتم" : "كتم"}>
        {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
      </button>
      <select className="wp-speed" value={speed} onChange={(e) => changeSpeed(Number(e.target.value))} aria-label="سرعة التشغيل">
        {SPEEDS.map((s) => <option key={s} value={s}>{arDigits(String(s))}×</option>)}
      </select>
      <button type="button" className="wp-btn" onClick={full} aria-label="ملء الشاشة"><Maximize2 size={16} aria-hidden /></button>
    </div>
  );

  if (youtubeId) {
    return (
      <div className="watch-outer">
        {title ? <div className="wp-head"><h3 className="wp-title">{title}</h3></div> : null}
        <div className="watch-frame" ref={frame}>
          <div className="wp-stage" onClick={toggle} role="presentation">
            <div ref={host} className="wp-yt" />
            {!ready ? <div className="wp-loading">جارٍ التحميل…</div> : null}
          </div>
          {chrome}
        </div>
      </div>
    );
  }
  if (src) {
    return (
      <div className="watch-outer">
        {title ? <div className="wp-head"><h3 className="wp-title">{title}</h3></div> : null}
        <div className="watch-frame" ref={frame}>
        <div className="wp-stage">
          <video
            ref={video} playsInline className="wp-video" src={src}
            onLoadedMetadata={() => { if (video.current) { if (start > 2) video.current.currentTime = start; setDur(video.current.duration || 0); } }}
            onTimeUpdate={() => { if (video.current) { setTime(video.current.currentTime); save(video.current.currentTime); } }}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          />
        </div>
        {chrome}
        </div>
      </div>
    );
  }
  return <p className="small muted">الفيديو لسه ما اترفعش.</p>;
}
