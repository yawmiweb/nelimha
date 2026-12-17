"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Maximize2, Minimize2, Pause, Play, RectangleHorizontal, RotateCcw, RotateCw,
  Settings, Volume1, Volume2, VolumeX, Check, Gauge, MonitorPlay,
} from "lucide-react";
import { saveNodePositionAction } from "@/app/app/student/actions";

export type Chapter = { title: string; startSec: number };

/**
 * مشغّل نِلِمّها: ملف فيديو بتاعنا على عنصر video أصلي.
 * - لمسة على الفيديو بتفتح/تقفل التحكم بس، مش بتوقف التشغيل.
 * - التحكم يختفي لوحده بعد ٣ ثواني، ومعاه الشريط والوقت.
 * - دبل كليك يمين +١٠ / شمال −١٠ مع أنيميشن، وكيبورد: مسافة وأسهم وf.
 * - نقط الأجزاء مدمجة في شريط التقدم، والجزء الحالي ووقته بيبانوا جنب زرار التشغيل.
 */
export function PlatformPlayer({
  src, poster, title = "", startAt = 0, chapters = [], courseId, nodeId,
}: {
  src: string;
  poster?: string;
  title?: string;
  startAt?: number;
  chapters?: Chapter[];
  courseId?: string;
  nodeId?: string;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimer = useRef<number | null>(null);
  const lastTap = useRef(0);
  const tapTimer = useRef<number | null>(null);
  const lastSaved = useRef(0);

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(startAt);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [quality, setQuality] = useState("HD");
  const [visible, setVisible] = useState(true);
  const [started, setStarted] = useState(false);
  const [full, setFull] = useState(false);
  const [wide, setWide] = useState(false);
  const [menu, setMenu] = useState<null | "speed" | "quality" | "settings">(null);
  const [flash, setFlash] = useState<{ dir: 1 | -1; id: number } | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  const fmt = useCallback((sec: number) => {
    const t = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }, []);

  const sorted = useMemo(
    () => chapters.filter((c) => Number.isFinite(c.startSec)).slice().sort((a, b) => a.startSec - b.startSec),
    [chapters]
  );
  const current = useMemo(() => {
    let found: Chapter | null = null;
    for (const c of sorted) if (time + 0.4 >= c.startSec) found = c;
    return found;
  }, [sorted, time]);

  const hideSoon = useCallback(() => {
    setVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused) { setVisible(false); setMenu(null); }
    }, 3000);
  }, []);

  const play = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
    hideSoon();
  }, [hideSoon]);

  const seekTo = useCallback((sec: number) => {
    const v = videoRef.current;
    if (!v) return;
    const d = v.duration || duration || 0;
    v.currentTime = Math.min(Math.max(0, sec), d || sec);
    setTime(v.currentTime);
  }, [duration]);

  const bump = useCallback((delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    seekTo(v.currentTime + delta);
    setFlash({ dir: delta > 0 ? 1 : -1, id: Date.now() });
    hideSoon();
  }, [hideSoon, seekTo]);

  const toggleFull = useCallback(async () => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else await el.requestFullscreen().catch(() => {});
  }, []);

  // أول تشغيل: بنحمّل الفيديو وقت الضغطة بس (صفر تحميل قبل كده).
  const begin = useCallback(() => {
    if (!started) {
      setStarted(true);
      hideSoon();
      window.setTimeout(() => {
        const v = videoRef.current;
        if (v) { v.currentTime = startAt || 0; void v.play().catch(() => {}); }
      }, 30);
      return;
    }
    play();
  }, [hideSoon, play, startAt, started]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !started) return;
    const onTime = () => {
      setTime(v.currentTime);
      const b = v.buffered;
      if (b.length) setBuffered(b.end(b.length - 1));
      // حفظ الموضع كل ١٠ ثواني عشان الطالب يكمل من مكانه.
      const now = Date.now();
      if (courseId && nodeId && now - lastSaved.current > 10000) {
        lastSaved.current = now;
        try { void saveNodePositionAction(courseId, nodeId, Math.floor(v.currentTime)); } catch { /* مش مشكلة */ }
      }
    };
    const onMeta = () => setDuration(v.duration || 0);
    const onPlay = () => { setPlaying(true); hideSoon(); };
    const onPause = () => { setPlaying(false); setVisible(true); };
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
    };
  }, [courseId, hideSoon, nodeId, started]);

  useEffect(() => {
    const onFs = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); started ? play() : begin(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); bump(-5); }
      else if (e.key === "ArrowRight") { e.preventDefault(); bump(5); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); void toggleFull(); }
      else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        const v = videoRef.current; if (!v) return;
        v.muted = !v.muted; setMuted(v.muted);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [begin, bump, play, started, toggleFull]);

  const onSurfaceClick = () => {
    // اللمسة بتفتح/تقفل التحكم بس — التشغيل من زرار التشغيل.
    if (lastTap.current && Date.now() - lastTap.current < 300) return;
    tapTimer.current = window.setTimeout(() => {
      setVisible((v) => !v);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      if (!visible) hideSoon();
    }, 240);
    lastTap.current = Date.now();
  };

  const onSurfaceDouble = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tapTimer.current) window.clearTimeout(tapTimer.current);
    lastTap.current = 0;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    bump(x > rect.width / 2 ? 10 : -10);
  };

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  const bufPct = duration ? Math.min(100, (buffered / duration) * 100) : 0;
  const shown = sorted.length ? Math.round((sorted.filter((c) => c.startSec <= time + 0.4).length / sorted.length) * 100) : 0;

  return (
    <div
      ref={wrapRef}
      className={`pp${visible || !playing ? " is-awake" : ""}${full ? " is-full" : ""}${wide ? " is-wide" : ""}`}
      dir="rtl"
      onMouseMove={hideSoon}
      onMouseLeave={() => { if (playing) setVisible(false); }}
    >
      {started ? (
        <video
          ref={videoRef}
          className="pp-video"
          src={src}
          poster={poster}
          playsInline
          preload="none"
          onClick={() => { /* اللمسة على الفيديو مش بتوقف */ }}
        />
      ) : (
        <button type="button" className="pp-cover" onClick={begin} aria-label="شغّل الفيديو">
          {poster ? <img src={poster} alt="" className="pp-cover-img" /> : <span className="pp-cover-plain" />}
          <span className="pp-cover-btn"><Play size={26} /></span>
          {title ? <span className="pp-cover-title">{title}</span> : null}
        </button>
      )}

      <div className="pp-surface" onClick={onSurfaceClick} onDoubleClick={onSurfaceDouble} aria-hidden="true" />

      {flash ? (
        <div key={flash.id} className={`pp-flash pp-flash-${flash.dir > 0 ? "fwd" : "back"}`}>
          {flash.dir > 0 ? <RotateCw size={18} /> : <RotateCcw size={18} />}
          <span>{flash.dir > 0 ? "+10 ثانية" : "−10 ثانية"}</span>
        </div>
      ) : null}

      <div className="pp-bar">
        <div className="pp-line">
          <span className="pp-fill" style={{ width: `${pct}%` }} />
          <span className="pp-buf" style={{ width: `${bufPct}%` }} />
          {sorted.map((c) => (
            <button
              key={`${c.title}-${c.startSec}`}
              type="button"
              className="pp-dot"
              style={{ insetInlineStart: `${duration ? (c.startSec / duration) * 100 : 0}%` }}
              title={`${c.title} · ${fmt(c.startSec)}`}
              aria-label={`${c.title} — ${fmt(c.startSec)}`}
              onClick={(e) => { e.stopPropagation(); seekTo(c.startSec); }}
            />
          ))}
          <input
            className="pp-range"
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            value={Math.floor(time)}
            onInput={(e) => { setScrubbing(true); seekTo(Number((e.target as HTMLInputElement).value)); }}
            onMouseDown={() => setScrubbing(true)}
            onMouseUp={() => setScrubbing(false)}
            onTouchEnd={() => setScrubbing(false)}
            aria-label="موضع التشغيل"
          />
          {scrubbing ? (
            <span className="pp-tip" style={{ insetInlineStart: `${pct}%` }}>
              {current ? `${current.title} · ${fmt(time)}` : fmt(time)}
            </span>
          ) : null}
        </div>

        <div className="pp-controls">
          <button type="button" className="pp-btn" onClick={started ? play : begin} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>

          {current ? <span className="pp-chapter">{current.title} · {fmt(current.startSec)}</span> : null}

          <button type="button" className="pp-btn" onClick={() => { const v = videoRef.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); }} aria-label={muted ? "إلغاء الكتم" : "كتم الصوت"}>
            {muted || volume === 0 ? <VolumeX size={19} /> : volume < 0.5 ? <Volume1 size={19} /> : <Volume2 size={19} />}
          </button>
          <input
            className="pp-vol" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume}
            onInput={(e) => { const v = videoRef.current; const n = Number((e.target as HTMLInputElement).value); if (v) { v.volume = n; v.muted = n === 0; } setVolume(n); setMuted(n === 0); }}
            aria-label="مستوى الصوت"
          />

          <span className="pp-time">{fmt(time)}<span className="pp-slash">/</span>{fmt(duration)}</span>
          <span className="pp-grow" />

          <div className="pp-menu-wrap">
            <button type="button" className="pp-pill" onClick={() => setMenu(menu === "speed" ? null : "speed")} aria-label="سرعة التشغيل">
              <Gauge size={16} /><span>{rate}×</span>
            </button>
            {menu === "speed" ? (
              <div className="pp-menu" role="menu">
                {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                  <button key={r} type="button" role="menuitem" className={`pp-menu-item${r === rate ? " is-on" : ""}`}
                    onClick={() => { setRate(r); if (videoRef.current) videoRef.current.playbackRate = r; setMenu(null); }}>
                    <span>{r}×</span>{r === rate ? <Check size={14} /> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="pp-menu-wrap">
            <button type="button" className="pp-pill" onClick={() => setMenu(menu === "quality" ? null : "quality")} aria-label="الجودة">
              <MonitorPlay size={16} /><span>{quality}</span>
            </button>
            {menu === "quality" ? (
              <div className="pp-menu" role="menu">
                {["HD", "SD"].map((q) => (
                  <button key={q} type="button" role="menuitem" className={`pp-menu-item${q === quality ? " is-on" : ""}`}
                    onClick={() => { setQuality(q); setMenu(null); }}>
                    <span>{q}</span>{q === quality ? <Check size={14} /> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="pp-menu-wrap">
            <button type="button" className="pp-btn" onClick={() => setMenu(menu === "settings" ? null : "settings")} aria-label="إعدادات المشغّل">
              <Settings size={18} />
            </button>
            {menu === "settings" ? (
              <div className="pp-menu" role="menu">
                <div className="pp-menu-note">تقدّمك في الأجزاء: {shown}%</div>
                <button type="button" role="menuitem" className="pp-menu-item" onClick={() => { setRate(1); if (videoRef.current) videoRef.current.playbackRate = 1; setMenu(null); }}>
                  <span>إرجاع السرعة لـ1×</span>
                </button>
              </div>
            ) : null}
          </div>

          <button type="button" className="pp-btn" onClick={() => setWide((w) => !w)} aria-label={wide ? "وضع عادي" : "وضع عريض"}>
            <RectangleHorizontal size={18} />
          </button>
          <button type="button" className="pp-btn" onClick={() => void toggleFull()} aria-label={full ? "خروج من ملء الشاشة" : "ملء الشاشة"}>
            {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
