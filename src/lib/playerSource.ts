/**
 * تعريف المصدر وقراءة الرابط: منطق نقي بدون DOM، فبيستخدمه السيرفر
 * (صفحة عنصر الكورس) والمتصفح (المشغّل) على نفس القاعدة.
 */

export type PlayerSource =
  | { kind: "youtube"; videoId: string }
  | { kind: "drive"; fileId: string }
  | { kind: "file"; src: string };

export interface AdapterCaps { time: boolean; rate: boolean; seek: boolean; mute: boolean; quality?: boolean }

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
  setVolume?(v: number): void;
  quality?(): string;
  qualities?(): string[];
  setQuality?(q: string): void;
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

