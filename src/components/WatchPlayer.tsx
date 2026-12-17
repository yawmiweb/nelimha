"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { saveNodePositionAction } from "@/app/app/student/actions";
import { createAdapter, sourceKey, type AdapterCaps, type PlayerAdapter, type PlayerSource } from "@/components/playerAdapters";

function arDigits(s: string) {
  return s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}
function clock(sec: number, withHours = false) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (withHours || h > 0) {
    return arDigits(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`);
  }
  return arDigits(`${m}:${String(r).padStart(2, "0")}`);
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

/**
 * مشغل واحد لكل صفحات المنصة. المصدر (يوتيوب / درايف / ملف عندنا) بيتحدد في
 * playerAdapters، وكل حاجة هنا — الكنترولات، شريط التقدم، استكمال المكان،
 * العنوان — شغالة فوق المحوّل من غير ما تعرف الفيديو مستضاف فين.
 */
export function WatchPlayer({
  source, title = "", start, courseId, nodeId, autoplay = false, mark = "", markers = [],
}: { source: PlayerSource | null; title?: string; start: number; courseId: string; nodeId: string; autoplay?: boolean; mark?: string; markers?: number[] }) {
  const host = useRef<HTMLDivElement | null>(null);
  const frame = useRef<HTMLDivElement | null>(null);
  const adapter = useRef<PlayerAdapter | null>(null);
  const last = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(start || 0);
  const [dur, setDur] = useState(0);
  const [muted, setMuted] = useState(autoplay);
  const [speed, setSpeed] = useState(1);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [caps, setCaps] = useState<AdapterCaps>({ time: true, rate: true, seek: true, mute: true });
  // غلاف بتاعنا فوق الفيديو لحد أول تشغيل: بيغطي شريط عنوان يوتيوب اللي بيظهر قبل التشغيل،
  // وبيخلّي المشغّل يبان مشغّلنا من أول لحظة.
  const [started, setStarted] = useState(autoplay);
  // الحالة المكبّرة (ملء الشاشة): ليها شكل الشريط المرجعي، والمدمجة تفضل زي ما هي.
  const [big, setBig] = useState(false);
  // العلامة المائية جوّه مستطيل المشغّل بالظبط: أفقية، في الهوامش والأركان،
  // عمرها ما تعدّي على زرار التشغيل ولا على نص القايمة تحت.
  const [markSpot, setMarkSpot] = useState<{ top?: string; bottom?: string; left?: string; right?: string; on: boolean }>({ top: "12%", left: "4%", on: true });

  const save = useCallback((seconds: number) => {
    const s = Math.max(0, Math.floor(seconds));
    if (!s || Math.abs(s - last.current) < 5) return;
    last.current = s;
    try { void saveNodePositionAction(courseId, nodeId, s); } catch {}
  }, [courseId, nodeId]);

  const key = sourceKey(source);

  // لو المصدر ما جهزش في ١٥ ثانية، بنقول للطالب إن فيه مشكلة بدل تحميل أبدي.
  useEffect(() => {
    if (!started || ready || failed) return;
    const t = window.setTimeout(() => {
      setFailed((f) => f ?? "الفيديو مأخدش وقت التحميل. جرّب تحدّث الصفحة، ولو المشكلة فضلت كلّم الدعم.");
    }, 15000);
    return () => window.clearTimeout(t);
  }, [started, ready, failed, key]);

  useEffect(() => {
    // المشغّل نفسه (وإطار يوتيوب) ما بيتركّبش غير لما الطالب يضغط تشغيل:
    // أول حاجة بيشوفها بتبقى غلاف نضيف بصورة الفيديو، من غير أي شريط عنوان من المستضيف.
    if (!source || !host.current || !started) return;
    // أول تركيب للمشغّل بيحصل بعد ضغطة الطالب، فبيبدأ التشغيل على طول
    const a = createAdapter(source, host.current, { start, autoplay: true }, {
      onReady: (d) => { setDur(d); setReady(true); setFailed(null); },
      onState: (p) => setPlaying(p),
      onError: (reason) => { setFailed(reason); setReady(false); },
    });
    adapter.current = a;
    setCaps(a.caps);
    setReady(false);
    setFailed(null);
    const timer = window.setInterval(() => {
      const p = adapter.current;
      if (!p?.caps.time) return;
      const t = p.time();
      setTime(t);
      if (p.isPlaying()) save(t);
    }, 1000);
    return () => { window.clearInterval(timer); a.destroy(); adapter.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, start, autoplay, started]);

  useEffect(() => {
    const onFs = () => setBig(Boolean(document.fullscreenElement) && document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // التعتيم لما الصفحة تتخفي: بنوقف التشغيل من المحوّل بدل ما نغطي الإطار
  useEffect(() => {
    const stop = () => adapter.current?.pause();
    window.addEventListener("nelimha:pauseall", stop);
    return () => window.removeEventListener("nelimha:pauseall", stop);
  }, []);

  const toggle = () => {
    const a = adapter.current;
    setStarted(true);
    if (!a) return;
    a.isPlaying() ? a.pause() : a.play();
  };
  const seekTo = (sec: number) => { adapter.current?.seek(sec); setTime(sec); };
  const seekBy = (d: number) => seekTo(Math.max(0, Math.min(dur || time + d, time + d)));
  const toggleMute = () => { const next = !muted; setMuted(next); adapter.current?.setMuted(next); };
  const changeSpeed = (s: number) => { setSpeed(s); adapter.current?.setRate(s); };
  const full = () => {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  const progress = dur ? Math.min(100, (time / dur) * 100) : 0;
  // غلاف من عند المستضيف نفسه: صورة الفيديو بتاعته، مش إطار المشغّل
  const coverArt = source?.kind === "youtube" ? `https://i.ytimg.com/vi/${source.videoId}/hqdefault.jpg` : null;

  const longForm = dur >= 3600;
  // الشريط زي المرجع: شريط كامل بعرض الفيديو في أخره، خط التقدم فوق والكنترولات
  // صف واحد هادي تحته. الترتيب معكوس للعربي: التشغيل أول حاجة على اليمين،
  // وخط التقدم بيتحرك من اليمين للشمال.
  const chrome = (
    <div className="wp-bar">
      <div className="wp-line">
        {caps.time ? (
          <>
            <input
              className="wp-range" type="range" min={0} max={Math.max(1, Math.floor(dur))} value={Math.floor(time)}
              onChange={(e) => seekTo(Number(e.target.value))} aria-label="شريط التقدم"
              style={{ background: `linear-gradient(to left, var(--accent) ${progress}%, rgba(255,255,255,.22) ${progress}%)` }}
            />
            {markers.length ? (
              <span className="wp-segs" aria-hidden>
                {markers.map((m, i) => <i key={i} style={{ insetInlineStart: `${m}%` }} />)}
              </span>
            ) : null}
          </>
        ) : null}
      </div>
      <div className="wp-row">
        <button type="button" className="wp-btn wp-play" onClick={toggle} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>
          {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
        </button>
        {caps.time ? (
          <span className="wp-time" dir="ltr"><span className="wp-now">{clock(time, longForm)}</span><span aria-hidden>/</span><span>{clock(dur, longForm)}</span></span>
        ) : (
          <span className="wp-time wp-time-note">الفيديو ده بيتشغّل من عند المستضيف</span>
        )}
        {caps.seek ? <button type="button" className="wp-btn" onClick={() => seekBy(-10)} aria-label="رجوع ١٠ ثواني"><RotateCcw size={15} aria-hidden /><span className="wp-skip-n" aria-hidden>١٠</span></button> : null}
        {caps.seek ? <button type="button" className="wp-btn" onClick={() => seekBy(10)} aria-label="تقديم ١٠ ثواني"><RotateCw size={15} aria-hidden /><span className="wp-skip-n" aria-hidden>١٠</span></button> : null}
        <span className="wp-grow" />
        {caps.mute ? (
          <button type="button" className="wp-btn" onClick={toggleMute} aria-label={muted ? "إلغاء الكتم" : "كتم"}>
            {muted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />}
          </button>
        ) : null}
        {caps.rate ? (
          <select className="wp-speed" value={speed} onChange={(e) => changeSpeed(Number(e.target.value))} aria-label="سرعة التشغيل">
            {SPEEDS.map((v) => <option key={v} value={v}>{arDigits(String(v))}×</option>)}
          </select>
        ) : null}
        <button type="button" className="wp-btn" onClick={full} aria-label="ملء الشاشة"><Maximize2 size={15} aria-hidden /></button>
      </div>
    </div>
  );

  if (!source) return <p className="small muted">الفيديو لسه ما اترفعش.</p>;

  return (
    <div className="watch-outer">
      <div className={`watch-frame${big ? " is-full" : ""}`} ref={frame}>
        <div className="wp-stage" onClick={toggle} role="presentation">
          <div ref={host} className="wp-yt" />
          {mark ? (
            <span
              className="wp-mark"
              aria-hidden
              style={{ top: markSpot.top, bottom: markSpot.bottom, left: markSpot.left, right: markSpot.right, opacity: markSpot.on ? 0.6 : 0 }}
            >
              {arDigits(String(mark).replace(/\u0640/g, ""))}
            </span>
          ) : null}
          {title && started ? <span className="wp-caption" aria-hidden>{title}</span> : null}
          {started && !playing && !failed ? (
            <button type="button" className="wp-bigplay" onClick={(e) => { e.stopPropagation(); toggle(); }} aria-label="تشغيل الفيديو">
              <Play size={26} aria-hidden />
            </button>
          ) : null}
          {!started && !failed ? (
            <div className="wp-cover">
              {coverArt ? <img className="wp-cover-img" src={coverArt} alt="" aria-hidden /> : <span className="wp-cover-art" aria-hidden="true" />}
              <span className="wp-cover-mark" aria-hidden="true">نلمها</span>
              <button type="button" className="wp-cover-play" onClick={(e) => { e.stopPropagation(); toggle(); }} aria-label="تشغيل الفيديو">
                <Play size={26} aria-hidden />
              </button>
              <span className="wp-cover-note">محاضرة مسجّلة — اضغط تشغيل</span>
            </div>
          ) : null}
          {failed ? (
            <div className="wp-failed" role="alert">
              <span>{failed}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={(e) => { e.stopPropagation(); window.location.reload(); }}>
                تحديث الصفحة
              </button>
            </div>
          ) : !ready ? <div className="wp-loading">جارٍ التحميل…</div> : null}
        </div>
        {failed ? null : chrome}
      </div>
    </div>
  );
}
