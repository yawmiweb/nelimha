"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pct } from "@/components/ui";
import {
  Maximize2, Minimize2, Pause, Play, RectangleHorizontal, RotateCcw, RotateCw,
  Settings, Volume1, Volume2, VolumeX, Check,
} from "lucide-react";
import { saveNodePositionAction } from "@/app/app/student/actions";
import { createAdapter, type PlayerAdapter, type PlayerSource } from "@/components/playerAdapters";

export type Chapter = { title: string; startSec: number };

const QUALITY_LABEL: Record<string, string> = {
  highres: "4K", hd2160: "4K", hd1440: "2K", hd1080: "1080p", hd720: "HD",
  large: "480p", medium: "360p", small: "240p", tiny: "144p", auto: "تلقائي", default: "تلقائي",
};

/**
 * مشغّل نِلِمّها: واجهة واحدة فوق أي مصدر (يوتيوب رسمي بـIFrame API / ملف عندنا).
 * كل التحكم بتاعنا، الشريط والنقط، الأزرار، الاختفاء، الدبل كليك، الكيبورد، * والمصدر بيتغيّر من المحوّل من غير ما الواجهة تعرف.
 */
export function PlatformPlayer({
  source, poster, title = "", startAt = 0, chapters = [], courseId, nodeId, durationHint = 0, skin = "default", layout = "clean", playlist = [],
}: {
  source: PlayerSource | null;
  poster?: string;
  title?: string;
  startAt?: number;
  chapters?: Chapter[];
  courseId?: string;
  nodeId?: string;
  durationHint?: number;
  skin?: "default" | "cinema" | "paper";
  layout?: "clean" | "cinema" | "study";
  playlist?: { id: string; title: string; href: string; active?: boolean; locked?: boolean; done?: boolean }[];
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const adapterRef = useRef<PlayerAdapter | null>(null);
  const hideTimer = useRef<number | null>(null);
  const lastTap = useRef(0);
  const tapTimer = useRef<number | null>(null);
  const lastSaved = useRef(0);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(startAt);
  const [duration, setDuration] = useState(durationHint || 0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [quality, setQuality] = useState("");
  const [qualityList, setQualityList] = useState<string[]>([]);
  const [visible, setVisible] = useState(true);
  const [full, setFull] = useState(false);
  const [wide, setWide] = useState(false);
  const [menu, setMenu] = useState<null | "speed" | "quality" | "settings">(null);
  const [flash, setFlash] = useState<{ dir: 1 | -1; id: number } | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // نسبة الفيديو نفسه: أفقي 16:9، عمودي 9:16. بنقراها من عنصر الفيديو أول ما يشتغل،
  // والافتراضي 16:9 لأن أغلب المحاضرات تسجيل شاشة أو كاميرا أفقية.
  const [ratio, setRatio] = useState<number | null>(null);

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
      if (adapterRef.current && adapterRef.current.isPlaying()) { setVisible(false); setMenu(null); }
    }, 3000);
  }, []);

  const play = useCallback(() => {
    const a = adapterRef.current;
    if (!a) return;
    if (a.isPlaying()) a.pause();
    else a.play();
    hideSoon();
  }, [hideSoon]);

  const seekTo = useCallback((sec: number) => {
    const a = adapterRef.current;
    if (!a) return;
    const d = a.duration() || duration || 0;
    const target = Math.min(Math.max(0, sec), d || sec);
    a.seek(target);
    setTime(target);
  }, [duration]);

  const bump = useCallback((delta: number) => {
    const a = adapterRef.current;
    if (!a) return;
    seekTo(a.time() + delta);
    setFlash({ dir: delta > 0 ? 1 : -1, id: Date.now() });
    hideSoon();
  }, [hideSoon, seekTo]);

  const toggleFull = useCallback(async () => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else await el.requestFullscreen().catch(() => {});
  }, []);

  // أول ضغطة تشغيل بس هي اللي بتعمل المشغّل (صفر iframe أو تحميل قبل كده).
  const begin = useCallback(() => {
    if (!source) return;
    if (started) { play(); return; }
    setStarted(true);
    hideSoon();
  }, [hideSoon, play, source, started]);

  useEffect(() => {
    if (!started || !source || !hostRef.current) return;
    const a = createAdapter(source, hostRef.current, { start: startAt, autoplay: true }, {
      onReady: (d) => {
        setDuration(d || 0);
        setFailed(null);
        try { setQualityList((a.qualities?.() ?? []).filter((q) => q !== "auto" && q !== "default")); } catch {}
        try { const q = a.quality?.() ?? ""; setQuality(q === "unknown" ? "" : q); } catch {}
      },
      onState: (p) => setPlaying(p),
      onError: (reason) => setFailed(reason),
    });
    adapterRef.current = a;
    return () => { adapterRef.current = null; a.destroy(); };
  }, [source, startAt, started]);

  // المحوّل مالوش حدث «الوقت اتغيّر» (يوتيوب)، فبنقرا الوقت بنفسنا.
  useEffect(() => {
    if (!started) return;
    const tick = window.setInterval(() => {
      const a = adapterRef.current;
      if (!a) return;
      setTime(a.time());
      const d = a.duration();
      if (d && Math.abs(d - duration) > 0.5) setDuration(d);
      const now = Date.now();
      if (courseId && nodeId && now - lastSaved.current > 10000) {
        lastSaved.current = now;
        try { void saveNodePositionAction(courseId, nodeId, Math.floor(a.time())); } catch { /* مش مشكلة */ }
      }
    }, 250);
    return () => window.clearInterval(tick);
  }, [courseId, duration, nodeId, started]);

  useEffect(() => {
    if (!started) return;
    const t = window.setInterval(() => {
      const v = hostRef.current?.querySelector("video") as HTMLVideoElement | null;
      if (v && v.videoWidth && v.videoHeight) {
        setRatio(v.videoWidth / v.videoHeight);
        window.clearInterval(t);
      }
    }, 400);
    return () => window.clearInterval(t);
  }, [started]);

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
        const a = adapterRef.current; if (!a) return;
        const next = !muted; a.setMuted(next); setMuted(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [begin, bump, muted, play, started, toggleFull]);

  const onSurfaceClick = () => {
    // السطح الشفاف بيغطي الغلاف، فلازم الضغطة الأولى تبدأ التشغيل
    // وإلا زرار التشغيل تحت الغلاف عمره ما بيتوصل له بالماوس.
    if (!started) { begin(); return; }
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

  const caps = adapterRef.current?.caps;
  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  const shown = sorted.length ? Math.round((sorted.filter((c) => c.startSec <= time + 0.4).length / sorted.length) * 100) : 0;

  const totalDur = duration || durationHint || 0;

  return (
    <div
      ref={wrapRef}
      data-skin={skin}
      data-layout={layout}
      className={`pp${visible || !playing ? " is-awake" : ""}${full ? " is-full" : ""}${wide ? " is-wide" : ""}`}
      dir="rtl"
      style={{ ["--pp-ratio" as any]: ratio ?? 16 / 9, maxWidth: (ratio ?? 16 / 9) < 1 ? 420 : 980 }}
    >
      <div className="pp-stage">
        {started ? <div ref={hostRef} className="pp-host" /> : (
          <button type="button" className="pp-cover" onClick={begin} aria-label="شغّل الفيديو">
            {poster ? <img src={poster} alt="" className="pp-cover-img" /> : <span className="pp-cover-plain" />}
            <span className="pp-cover-btn"><Play size={26} /></span>
            {title ? <span className="pp-cover-title">{title}</span> : null}
          </button>
        )}
        <div className="pp-surface" onClick={onSurfaceClick} onDoubleClick={onSurfaceDouble} aria-hidden="true" />
        {failed ? <div className="pp-error"><p>{failed}</p></div> : null}
        {flash ? (
          <div key={flash.id} className={`pp-flash pp-flash-${flash.dir > 0 ? "fwd" : "back"}`}>
            {flash.dir > 0 ? <RotateCw size={17} strokeWidth={2} /> : <RotateCcw size={17} strokeWidth={2} />}
            <span>{flash.dir > 0 ? "+10 ثانية" : "−10 ثانية"}</span>
          </div>
        ) : null}
      </div>

      {layout === "study" && (playlist.length || sorted.length) ? (
        <aside className="pp-rail" aria-label="أجزاء المحاضرة">
          <div className="pp-rail-head">{playlist.length ? "محتوى الوحدة" : "الأجزاء"}<span className="pp-rail-pct">{playlist.length ? `${playlist.filter((x) => x.done).length}/${playlist.length}` : `${shown}%`}</span></div>
          <div className="pp-rail-list">
            {playlist.length ? playlist.map((it, i) => (
              <a key={it.id} href={it.href}
                className={`pp-rail-item${it.active ? " is-on" : ""}${it.locked ? " is-locked" : ""}${it.done ? " is-past" : ""}`}
                aria-current={it.active ? "page" : undefined}>
                <span className="pp-rail-num">{it.locked ? "•" : i + 1}</span>
                <span className="pp-rail-title">{it.title}</span>
                <span className="pp-rail-time">{it.done ? "تم" : it.locked ? "مقفول" : ""}</span>
              </a>
            )) : sorted.map((c, i) => {
              const on = current === c;
              return (
                <button key={`${c.title}-${c.startSec}`} type="button"
                  className={`pp-rail-item${on ? " is-on" : ""}${time + 0.4 >= c.startSec ? " is-past" : ""}`}
                  onClick={() => seekTo(c.startSec)}>
                  <span className="pp-rail-num">{i + 1}</span>
                  <span className="pp-rail-title">{c.title}</span>
                  <span className="pp-rail-time">{fmt(c.startSec)}</span>
                </button>
              );
            })}
          </div>
        </aside>
      ) : null}

      <div className="pp-bar">
        <div className="pp-chapter-line">
          <span className="pp-chapter">{current ? `${current.title} · ${fmt(current.startSec)}` : (sorted.length ? "قبل أول جزء" : "")}</span>
          {scrubbing ? <span className="pp-tip">{current ? `${current.title} · ${fmt(time)}` : fmt(time)}</span> : null}
        </div>

        <div className="pp-controls">
          <button type="button" className="pp-btn pp-play" onClick={started ? play : begin} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>
            {playing ? <Pause size={24} strokeWidth={2} /> : <Play size={24} strokeWidth={2} />}
          </button>

          <span className="pp-time">{fmt(time)}<span className="pp-slash">/</span>{fmt(totalDur)}</span>

        <div className="pp-track-row">
          <div className="pp-line">
            <span className="pp-buf" style={{ width: `${pct}%` }} />
            <span className="pp-fill" style={{ width: `${pct}%` }} />
            <span className="pp-thumb" style={{ insetInlineStart: `${pct}%` }} />
            {sorted.map((c) => (
              <button
                key={`${c.title}-${c.startSec}`}
                type="button"
                className="pp-dot"
                style={{ insetInlineStart: `${totalDur ? (c.startSec / totalDur) * 100 : 0}%` }}
                title={`${c.title} · ${fmt(c.startSec)}`}
                aria-label={`${c.title}, ${fmt(c.startSec)}`}
                onClick={(e) => { e.stopPropagation(); seekTo(c.startSec); }}
              />
            ))}
            <input
              className="pp-range"
              type="range"
              min={0}
              max={Math.max(1, Math.floor(totalDur))}
              value={Math.floor(time)}
              onInput={(e) => { setScrubbing(true); seekTo(Number((e.target as HTMLInputElement).value)); }}
              onMouseDown={() => setScrubbing(true)}
              onMouseUp={() => setScrubbing(false)}
              onTouchEnd={() => setScrubbing(false)}
              aria-label="موضع التشغيل"
            />
          </div>
        </div>

          <div className="pp-menu-wrap pp-pill-wrap">
            <button type="button" className="pp-pill" onClick={() => setMenu(menu === "speed" ? null : "speed")} aria-label="سرعة التشغيل">
              <span>{rate}×</span>
            </button>
            {menu === "speed" ? (
              <div className="pp-menu" role="menu">
                {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                  <button key={r} type="button" role="menuitem" className={`pp-menu-item${r === rate ? " is-on" : ""}`}
                    onClick={() => { adapterRef.current?.setRate(r); setRate(r); setMenu(null); }}>
                    <span>{r}×</span>{r === rate ? <Check size={14} /> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="pp-menu-wrap pp-pill-wrap">
            <button type="button" className="pp-pill" onClick={() => setMenu(menu === "quality" ? null : "quality")} aria-label="الجودة">
              <span>{quality ? (QUALITY_LABEL[quality] ?? quality) : "HD"}</span>
            </button>
            {menu === "quality" ? (
              <div className="pp-menu" role="menu">
                {qualityList.length === 0 ? <div className="pp-menu-note">المصدر ده مش بيدعم تغيير الجودة من هنا.</div> : null}
                {qualityList.map((q) => (
                  <button key={q} type="button" role="menuitem" className={`pp-menu-item${q === quality ? " is-on" : ""}`}
                    onClick={() => { adapterRef.current?.setQuality?.(q); setQuality(q); setMenu(null); }}>
                    <span>{QUALITY_LABEL[q] ?? q}</span>{q === quality ? <Check size={14} /> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="pp-menu-wrap">
            <button type="button" className="pp-btn" onClick={() => setMenu(menu === "settings" ? null : "settings")} aria-label="إعدادات المشغّل">
              <Settings size={17} strokeWidth={2} />
            </button>
            {menu === "settings" ? (
              <div className="pp-menu" role="menu">
                <div className="pp-menu-note">تقدّمك في الأجزاء: <Pct value={shown} /></div>
                <div className="pp-menu-note">السرعة</div>
                <div className="pp-menu-row">
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <button key={r} type="button" role="menuitem" className={`pp-chip${r === rate ? " is-on" : ""}`}
                      onClick={() => { adapterRef.current?.setRate(r); setRate(r); }}>
                      {r}×
                    </button>
                  ))}
                </div>
                {qualityList.length ? (
                  <>
                    <div className="pp-menu-note">الجودة</div>
                    <div className="pp-menu-row">
                      {qualityList.map((q) => (
                        <button key={q} type="button" role="menuitem" className={`pp-chip${q === quality ? " is-on" : ""}`}
                          onClick={() => { adapterRef.current?.setQuality?.(q); setQuality(q); }}>
                          {QUALITY_LABEL[q] ?? q}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <button type="button" className="pp-btn pp-wide-btn" onClick={() => setWide((w) => !w)} aria-label={wide ? "وضع عادي" : "وضع عريض"}>
            <RectangleHorizontal size={17} strokeWidth={2} />
          </button>
          <button type="button" className="pp-btn" onClick={() => void toggleFull()} aria-label={full ? "خروج من ملء الشاشة" : "ملء الشاشة"}>
            {full ? <Minimize2 size={17} strokeWidth={2} /> : <Maximize2 size={17} strokeWidth={2} />}
          </button>

          <button
            type="button" className="pp-btn pp-vol-btn" aria-label={muted ? "إلغاء الكتم" : "كتم الصوت"}
            onClick={() => {
              const a = adapterRef.current; if (!a) return;
              const next = !muted; a.setMuted(next); setMuted(next);
            }}
          >
            {muted || volume === 0 ? <VolumeX size={17} strokeWidth={2} /> : volume < 0.5 ? <Volume1 size={17} strokeWidth={2} /> : <Volume2 size={17} strokeWidth={2} />}
          </button>
        </div>
      </div>
    </div>
  );
}
