"use client";

import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { usePathname, useRouter } from "next/navigation";
import { PageSkeleton, skeletonKindFor } from "./PageSkeleton";
import { setPendingPath } from "@/lib/navPending";

/**
 * حاوية المحتوى. المحتوى بيفضل مرسوم تحت طول الوقت، والهيكل طبقة فوقه بتتشال
 * لما المحتوى الجديد يكون جاهز. مفيش لحظة المنطقة فيها فاضية: يا هيكل يا محتوى.
 */
export function PageShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(true);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const clickPath = useRef<string>(pathname);
  const instant = useRef<{ el: HTMLDivElement; root: Root } | null>(null);

  // طبقة الهيكل بتتحط في الصفحة نفسها لحظة الضغط، قبل أي إعادة رسم من React،
  // عشان مفيش فريم واحد يعدي من غير هيكل.
  const showInstant = (kind: ReturnType<typeof skeletonKindFor>) => {
    if (instant.current) return;
    const host = document.querySelector(".page-shell");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "page-skel-layer";
    host.appendChild(el);
    const root = createRoot(el);
    root.render(<PageSkeleton kind={kind} />);
    instant.current = { el, root };
  };
  // الطبقات بتختفي بتلاشي قصير بعد ما المحتوى يكون مرسوم تحتها، مش بتتشال فجأة.
  const fadeOut = () => {
    const layers = document.querySelectorAll<HTMLElement>(".page-skel-layer");
    layers.forEach((el) => el.classList.add("is-out"));
    window.setTimeout(() => {
      layers.forEach((el) => el.remove());
      if (instant.current) { try { instant.current.root.unmount(); } catch {} instant.current = null; }
    }, 120);
  };

  // أول تحميل: الهيكل بييجي من السيرفر، وبيتشال أول ما المحتوى يبان.
  useEffect(() => {
    const el = contentRef.current;
    setPendingPath(null);
    const ready = el && (el.textContent ?? "").trim().length > 40;
    if (ready) setPending(false);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const href = a.getAttribute("href") ?? "";
      if (!href.startsWith("/app") || href === pathname) return;
      clickPath.current = pathname;
      setPendingPath(href);
      // الهيكل بقى بييجي من loading.tsx بشكل المسار المستهدف، فمفيش طبقة تانية فوقه.
      void showInstant;
      setPending(true);
    };
    // تحميل مسبق: أول ما الماوس يقف على لينك أو الإصبع يلمسه، بنجهّز الصفحة
    // قبل ما المستخدم يدوس، فأغلب التنقلات بتلاقي المحتوى جاهز.
    const warm = (e: Event) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      const href = a?.getAttribute("href") ?? "";
      if (!href.startsWith("/app") || href === pathname) return;
      try { router.prefetch(href); } catch {}
    };
    document.addEventListener("mouseover", warm, true);
    document.addEventListener("touchstart", warm, true);
    document.addEventListener("focusin", warm, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("mouseover", warm, true);
      document.removeEventListener("touchstart", warm, true);
      document.removeEventListener("focusin", warm, true);
    };
  }, [pathname]);

  useEffect(() => {
    if (!pending) return;
    let raf = 0;
    const started = Date.now();
    const check = () => {
      const el = contentRef.current;
      const text = el ? (el.textContent ?? "").trim() : "";
      const rich = !!el && (text.length > 400 || !!el.querySelector(".card, .stat-tile, .cover-card, .kpi, table, .soft-panel, .empty-state"));
      const moved = pathname !== clickPath.current;
      const settled = moved && rich && Date.now() - started > 120;
      if (settled || Date.now() - started > 6000) { fadeOut(); setPendingPath(null); setPending(false); return; }
      raf = requestAnimationFrame(check);
    };
    raf = requestAnimationFrame(check);
    return () => cancelAnimationFrame(raf);
  }, [pending, pathname]);

  return (
    <div className="page-shell">
      <div ref={contentRef}>{children}</div>
      {pending ? (
        <div className="page-skel-layer" aria-hidden="true">
          <PageSkeleton kind={skeletonKindFor(pathname)} />
        </div>
      ) : null}
    </div>
  );
}
