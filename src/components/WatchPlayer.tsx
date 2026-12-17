"use client";

import { useEffect, useRef } from "react";
import { saveNodePositionAction } from "@/app/app/student/actions";

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void }
}

export function WatchPlayer({
  youtubeId, src, title, start, courseId, nodeId, autoplay = false,
}: { youtubeId?: string | null; src?: string | null; title: string; start: number; courseId: string; nodeId: string; autoplay?: boolean }) {
  const host = useRef<HTMLDivElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const last = useRef(0);

  const save = (seconds: number) => {
    const s = Math.max(0, Math.floor(seconds));
    if (!s || Math.abs(s - last.current) < 4) return;
    last.current = s;
    try { void saveNodePositionAction(courseId, nodeId, s); } catch {}
  };

  useEffect(() => {
    if (!youtubeId || !host.current) return;
    let timer: any = null;
    let player: any = null;
    const boot = () => {
      player = new window.YT.Player(host.current, {
        videoId: youtubeId,
        playerVars: { start: Math.max(0, Math.floor(start)), rel: 0, modestbranding: 1, playsinline: 1, autoplay: autoplay ? 1 : 0, mute: autoplay ? 1 : 0 },
        events: {
          onReady: () => {
            if (start > 2) player.seekTo(start, true);
            timer = setInterval(() => {
              try { if (player?.getCurrentTime) save(player.getCurrentTime()); } catch {}
            }, 5000);
          },
        },
      });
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
    return () => { if (timer) clearInterval(timer); try { player?.destroy?.(); } catch {} };
  }, [youtubeId, start, autoplay]);

  if (youtubeId) {
    return (
      <div className="watch-frame">
        <span className="watch-frame-chip">{title}</span>
        <div className="watch-embed"><div ref={host} className="watch-embed-inner" /></div>
      </div>
    );
  }
  if (src) {
    return (
      <div className="watch-frame">
        <span className="watch-frame-chip">{title}</span>
        <video
          ref={video}
          controls
          playsInline
          className="watch-video"
          src={src}
          onLoadedMetadata={() => { if (start > 2 && video.current) video.current.currentTime = start; }}
          autoPlay={autoplay}
          muted={autoplay}
          onTimeUpdate={() => { if (video.current) save(video.current.currentTime); }}
        />
      </div>
    );
  }
  return <p className="small muted">الفيديو لسه ما اترفعش.</p>;
}
