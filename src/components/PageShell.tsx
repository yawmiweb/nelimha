"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { setPendingPath, usePendingPath } from "@/lib/navPending";
import { PageSkeleton, skeletonKindFor } from "./PageSkeleton";

/**
 * حاوية المحتوى. مفيش هيكل هنا: هيكل التحميل بييجي من loading.tsx بشكل المسار
 * المستهدف، فبيبقى على الشاشة هيكل واحد بس، وشكله صح من أول فريم.
 * المهمة الوحيدة هنا: نعلّم المسار المستهدف بدري، ونجهّز الصفحة قبل الضغط.
 */
export function PageShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const contentRef = useRef<HTMLDivElement | null>(null);
  const target = usePendingPath();
  const [pending, setPending] = useState(false);
  // المحتوى فاضي؟ الهيكل بيغطي أي لحظة المنطقة فيها فاضية، حتى أول تحميل الصفحة.
  const [empty, setEmpty] = useState(true);
  const startedAt = useRef(0);
  const targetRef = useRef<string | null>(null);

  // أول ما المسار الجديد يستقر، بنشيل علامة التحميل والهيكل.
  useEffect(() => { setPendingPath(null); }, [pathname]);

  // الهيكل بيفضل لحد ما المحتوى الجديد يبقى مرسوم فعلاً، وبعدها بيتلاشى.
  useEffect(() => {
    if (!pending) return;
    let raf = 0;
    const check = () => {
      const el = contentRef.current;
      const text = el ? (el.textContent ?? "").trim() : "";
      // المحتوى جاهز لما يبقى فيه نص حقيقي، مش لما يطابق قايمة كلاسات محددة:
      // صفحات زي «البحث» مافيهاش كارت ولا جدول على الحالة الافتراضية، فكانت
      // القايمة بتفشل والهيكل يفضل لحد السقف الزمني (6 ثواني).
      const rich = !!el && text.length > 40;
      // لازم المسار نفسه يكون وصل للهدف، وإلا كنا بنقيس محتوى الصفحة القديمة.
      const moved = !!targetRef.current && pathname === targetRef.current;
      if ((moved && rich && Date.now() - startedAt.current > 120) || Date.now() - startedAt.current > 1500) { targetRef.current = null; setPending(false); return; }
      raf = requestAnimationFrame(check);
    };
    raf = requestAnimationFrame(check);
    return () => cancelAnimationFrame(raf);
  }, [pending, pathname, target]);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const check = () => {
      const t = (el.textContent ?? "").trim();
      setEmpty(t.length < 40);
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    const id = window.setInterval(check, 150);
    return () => { mo.disconnect(); window.clearInterval(id); };
  }, []);

  useEffect(() => {
    const target = (a: HTMLAnchorElement | null) => {
      const href = a?.getAttribute("href") ?? "";
      if (!href.startsWith("/app") || href === pathname) return null;
      return href;
    };
    const warm = (e: Event) => {
      const href = target((e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null);
      if (!href) return;
      try { router.prefetch(href); } catch {}
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const href = target(a);
      if (!href) return;
      setPendingPath(href);
      targetRef.current = href;
      startedAt.current = Date.now();
      setPending(true);
    };
    document.addEventListener("mouseover", warm, true);
    document.addEventListener("touchstart", warm, true);
    document.addEventListener("focusin", warm, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("mouseover", warm, true);
      document.removeEventListener("touchstart", warm, true);
      document.removeEventListener("focusin", warm, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [pathname, router]);

  return (
    <div className="page-shell">
      <div ref={contentRef}>{children}</div>
      {(pending || empty) ? (
        <div className="page-skel-layer" aria-hidden="true">
          <PageSkeleton kind={skeletonKindFor(target ?? pathname)} />
        </div>
      ) : null}
    </div>
  );
}
