"use client";

/**
 * محوّل المصدر: المشغل بيتعامل مع واجهة واحدة، والمصدر بيتغيّر من هنا وبس.
 * youtube | drive | file — أي حاجة فوق المحوّل (الكنترولات، شريط التقدم،
 * استكمال المكان، العلامة المائية، الإيقاف عند اختفاء الصفحة) مش بتعرف المصدر.
 */

export type PlayerSource =
  | { kind: "youtube"; videoId: string }
  | { kind: "drive"; fileId: string }
  | { kind: "file"; src: string };

export interface AdapterCaps { time: boolean; rate: boolean; seek: boolean; mute: boolean }

export interface PlayerAdapter {
  caps: AdapterCaps;
  play(): void;
  pause(): void;
  seek(sec: number): void;
  time(): number;
  duration(): number;
  isPlaying(): boolean;
  setRate(rate: number): void;
  setMuted(muted: boolean): void;
  destroy(): void;
}

export function sourceKey(source: PlayerSource | null): string {
  if (!source) return "";
  if (source.kind === "youtube") return `youtube:${source.videoId}`;
  if (source.kind === "drive") return `drive:${source.fileId}`;
  return `file:${source.src}`;
}

/** بيقرا رابط المستخدم ويطلع منه مصدر معروف، أو الملف المرفوع بتاعنا. */
export function detectSource(input: { url?: string | null; fileSrc?: string | null }): PlayerSource | null {
  const url = (input.url || "").trim();
  if (url) {
    const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/i);
    if (yt) return { kind: "youtube", videoId: yt[1] };
    if (/^[\w-]{11}$/.test(url)) return { kind: "youtube", videoId: url };
    const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{10,})/i);
    if (drive) return { kind: "drive", fileId: drive[1] };
  }
  if (input.fileSrc) return { kind: "file", src: input.fileSrc };
  return null;
}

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
          hooks.onReady(e.target.getDuration?.() ?? 0);
          if (opts.start > 2) e.target.seekTo(opts.start, true);
          if (wantPlay) { wantPlay = false; e.target.playVideo?.(); }
        },
        onStateChange: (e: any) => hooks.onState(e.target.getPlayerState?.() === 1),
      },
    });
  });
  return {
    caps: { time: true, rate: true, seek: true, mute: true },
    play: () => { if (player?.playVideo) player.playVideo(); else wantPlay = true; },
    pause: () => player?.pauseVideo?.(),
    seek: (sec) => player?.seekTo?.(sec, true),
    time: () => player?.getCurrentTime?.() ?? 0,
    duration: () => player?.getDuration?.() ?? 0,
    isPlaying: () => player?.getPlayerState?.() === 1,
    setRate: (r) => player?.setPlaybackRate?.(r),
    setMuted: (m) => (m ? player?.mute?.() : player?.unMute?.()),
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
