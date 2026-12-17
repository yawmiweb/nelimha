"use client";

import { detectSource, sourceKey, type AdapterCaps, type PlayerAdapter, type PlayerSource } from "@/lib/playerSource";

export { detectSource, sourceKey };
export type { AdapterCaps, PlayerAdapter, PlayerSource };

/**
 * محوّل المصدر: المشغل بيتعامل مع واجهة واحدة، والمصدر بيتغيّر من هنا وبس.
 * youtube | drive | file — أي حاجة فوق المحوّل (الكنترولات، شريط التقدم،
 * استكمال المكان، العلامة المائية، الإيقاف عند اختفاء الصفحة) مش بتعرف المصدر.
 */

type Hooks = { onReady: (duration: number) => void; onState: (playing: boolean) => void; onError?: (reason: string) => void };

/* ---------- يوتيوب ---------- */

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void }
}

let ytPromise: Promise<any> | null = null;
function loadYT(): Promise<any> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytPromise) return ytPromise;
  ytPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    if (!document.getElementById("yt-iframe-api")) {
      const s = document.createElement("script");
      s.id = "yt-iframe-api";
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
  return ytPromise;
}

function youtubeAdapter(host: HTMLElement, videoId: string, opts: { start: number; autoplay: boolean }, hooks: Hooks): PlayerAdapter {
  let player: any = null;
  let destroyed = false;
  // لو الطالب داس تشغيل قبل ما المشغل يجهز، بننفّذ الطلب أول ما يجهز
  let wantPlay = false;
  void loadYT().then((YT) => {
    if (destroyed || !YT?.Player) return;
    player = new YT.Player(host, {
      videoId,
      playerVars: {
        controls: 0, rel: 0, iv_load_policy: 3, disablekb: 1, fs: 0, playsinline: 1,
        autoplay: opts.autoplay ? 1 : 0, mute: opts.autoplay ? 1 : 0,
        start: Math.max(0, Math.floor(opts.start)),
      },
      events: {
        onReady: (e: any) => {
          // الإطار بتاع يوتيوب مبياخدش أي ماوس: كل التحكم من شريطنا،
          // وكده قائمة يوتيوب اليمنى (نسخ لينك الفيديو / كود التضمين) مش بتوصل للطالب.
          try {
            // الإطار بياخد مقاسه الافتراضي 640×360؛ بنخليه يملأ المشغّل بتاعنا بالظبط.
            // YT.Player بيستبدل العنصر اللي بنمرّره بالإطار، فمش بنلاقيه جوه host.
            const f = (e.target.getIframe?.() as HTMLIFrameElement | undefined) ?? host.querySelector("iframe");
            if (f) {
              f.style.pointerEvents = "none";
              f.style.position = "absolute";
              f.style.inset = "0";
              f.style.width = "100%";
              f.style.height = "100%";
            }
          } catch {}
          hooks.onReady(e.target.getDuration?.() ?? 0);
          if (opts.start > 2) e.target.seekTo(opts.start, true);
          if (wantPlay) { wantPlay = false; e.target.playVideo?.(); }
        },
        onStateChange: (e: any) => hooks.onState(e.target.getPlayerState?.() === 1),
        // أخطاء يوتيوب: من غير المعالج ده المشغل بيفضل على «جارٍ التحميل» للأبد.
        onError: (e: any) => {
          const code = Number(e?.data);
          hooks.onError?.(
            code === 101 || code === 150 ? "صاحب الفيديو قافل التضمين، فالفيديو مش بيتشغّل هنا."
            : code === 100 || code === 2 ? "الفيديو مش موجود أو اللينك غلط."
            : "يوتيوب مش قادر يشغّل الفيديو دلوقتي. جرّب تحدّث الصفحة."
          );
        },
      },
    });
  });
  return {
    caps: { time: true, rate: true, seek: true, mute: true, quality: true },
    play: () => { if (player?.playVideo) player.playVideo(); else wantPlay = true; },
    pause: () => player?.pauseVideo?.(),
    seek: (sec) => player?.seekTo?.(sec, true),
    time: () => player?.getCurrentTime?.() ?? 0,
    duration: () => player?.getDuration?.() ?? 0,
    isPlaying: () => player?.getPlayerState?.() === 1,
    setRate: (r) => player?.setPlaybackRate?.(r),
    setMuted: (m) => (m ? player?.mute?.() : player?.unMute?.()),
    setVolume: (v) => { try { player?.setVolume?.(Math.round(Math.max(0, Math.min(1, v)) * 100)); } catch {} },
    quality: () => { try { return String(player?.getPlaybackQuality?.() ?? ""); } catch { return ""; } },
    qualities: () => { try { return (player?.getAvailableQualityLevels?.() ?? []).map(String); } catch { return []; } },
    setQuality: (q) => { try { player?.setPlaybackQuality?.(q); } catch {} },
    destroy: () => { destroyed = true; try { player?.destroy?.(); } catch {} player = null; },
  };
}

/* ---------- درايف ---------- */
/** معاينة درايف مالهاش واجهة تحكّم، فبنقولها بصراحة بدل ما نرسم كنترولات وهمية. */
function driveAdapter(host: HTMLElement, fileId: string, hooks: Hooks): PlayerAdapter {
  const frame = document.createElement("iframe");
  frame.src = `https://drive.google.com/file/d/${fileId}/preview`;
  frame.allow = "autoplay; fullscreen";
  frame.setAttribute("title", "مشغل الفيديو");
  frame.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0";
  host.appendChild(frame);
  hooks.onReady(0);
  return {
    caps: { time: false, rate: false, seek: false, mute: false },
    play: () => {}, pause: () => {}, seek: () => {},
    time: () => 0, duration: () => 0, isPlaying: () => false,
    setRate: () => {}, setMuted: () => {},
    destroy: () => { try { frame.remove(); } catch {} },
  };
}

/* ---------- ملف عندنا ---------- */

function fileAdapter(host: HTMLElement, src: string, opts: { start: number; autoplay: boolean }, hooks: Hooks): PlayerAdapter {
  const video = document.createElement("video");
  video.src = src;
  video.playsInline = true;
  video.preload = "metadata";
  video.style.cssText = "position:absolute;inset:0;width:100%;height:100%;background:#000";
  video.addEventListener("loadedmetadata", () => {
    if (opts.start > 2) video.currentTime = opts.start;
    hooks.onReady(video.duration || 0);
  });
  video.addEventListener("play", () => hooks.onState(true));
  video.addEventListener("pause", () => hooks.onState(false));
  // لو الملف نفسه مش موجود أو المتصفح رفض يشغّله، بنقولها بالعربي بدل ما نفضل على "جارٍ التحميل".
  video.addEventListener("error", () => hooks.onError?.(
    video.error?.code === 4 ? "مش قادر أشغّل الملف ده على المتصفح. جرّب تحدّث الصفحة." : "الملف مش متاح دلوقتي. جرّب تحدّث الصفحة."
  ));
  host.appendChild(video);
  if (opts.autoplay) void video.play().catch(() => {});
  return {
    caps: { time: true, rate: true, seek: true, mute: true },
    play: () => { void video.play().catch(() => {}); },
    pause: () => video.pause(),
    seek: (sec) => { video.currentTime = sec; },
    time: () => video.currentTime || 0,
    duration: () => video.duration || 0,
    isPlaying: () => !video.paused && !video.ended,
    setRate: (r) => { video.playbackRate = r; },
    setMuted: (m) => { video.muted = m; },
    destroy: () => { try { video.pause(); video.remove(); } catch {} },
  };
}

export function createAdapter(
  source: PlayerSource,
  host: HTMLElement,
  opts: { start: number; autoplay: boolean },
  hooks: Hooks
): PlayerAdapter {
  if (source.kind === "youtube") return youtubeAdapter(host, source.videoId, opts, hooks);
  if (source.kind === "drive") return driveAdapter(host, source.fileId, hooks);
  return fileAdapter(host, source.src, opts, hooks);
}
