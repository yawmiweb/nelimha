"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CoverArt, type CoverVariant } from "@/components/PlatformCover";
import { ar } from "@/lib/format";

/* شرائح الرئيسية: كل شريحة صف واحد في المصفوفة دي.
   القالب واحد لكل الشرائح، فإضافة شريحة = سطر محتوى مش تصميم.
   النصوص اللي تحت هي النصوص المعتمدة من صاحب المنصة. */
export type HeroSlide = {
  id: string;
  title: string;
  /* سطر الدعم اختياري: الشرائح الحالية من غير سطر، العنوان والزر وبس */
  line?: string;
  cta: string;
  href: string;
  art: CoverVariant;
  /* CTA مش بيتفعّل غير لما الصفحة اللي بيسمّيها تبقى موجودة فعلاً */
  ctaOff?: boolean;
};

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: "one-place",
    title: "كل حاجة بتدور عليها، نلمّها لمّها ليك، في منصة واحدة",
    cta: "افتح كورساتي",
    href: "/app/student/courses",
    art: "home",
  },
  {
    id: "pick-course",
    title: "اختار كورسك، واستمتع بتجربة جديدة وفريدة",
    cta: "شوف الكورسات",
    href: "/courses",
    art: "teachers",
  },
  {
    id: "subscribe-book",
    title: "اشترك في كورسك، واطلب كتابك بضغطة زر",
    cta: "اشترك في كورسك",
    href: "/app/student/courses",
    art: "plans",
  },
];

export function HeroSlides({ slides = HERO_SLIDES }: { slides?: HeroSlide[] }) {
  const [idx, setIdx] = useState(0);
  const startX = useRef<number | null>(null);
  const count = slides.length;
  const go = (k: number) => setIdx(Math.max(0, Math.min(count - 1, k)));

  return (
    <div className="hero">
      <div
        className="hero-viewport"
        onTouchStart={(e) => {
          startX.current = e.touches[0].clientX;
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") startX.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse" || startX.current === null) return;
          const dx = e.clientX - startX.current;
          startX.current = null;
          if (dx > 60) go(idx + 1);
          else if (dx < -60) go(idx - 1);
        }}
        onTouchEnd={(e) => {
          if (startX.current === null) return;
          const dx = e.changedTouches[0].clientX - startX.current;
          startX.current = null;
          // في RTL السحب ناحية اليمين معناها «اللي بعدها»
          if (dx > 40) go(idx + 1);
          else if (dx < -40) go(idx - 1);
        }}
      >
        <div className="hero-track" style={{ transform: `translateX(${idx * 100}%)` }}>
          {slides.map((s, k) => (
            <section
              key={s.id}
              className="pcover hero-slide"
              aria-label={s.title}
              aria-hidden={k !== idx}
            >
              <div className="pcover-text">
                {/* data-no-kashida: عنوان الشرائح من غير تطويل، العرض طبيعي */}
                <h2 className="pcover-title" data-no-kashida>{s.title}</h2>
                {s.line ? <p className="pcover-line">{s.line}</p> : null}
                {s.ctaOff ? (
                  <span className="pcover-cta is-off" aria-disabled="true">{s.cta}</span>
                ) : (
                  <Link href={s.href} className="pcover-cta" tabIndex={k === idx ? 0 : -1}>
                    {s.cta}
                  </Link>
                )}
              </div>
              <div className="pcover-art-slot">
                <CoverArt variant={s.art} />
              </div>
            </section>
          ))}
        </div>
      </div>
      {count > 1 && (
        <div className="hero-dots" role="tablist" aria-label="شرائح الصفحة الرئيسية">
          {slides.map((s, k) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={k === idx}
              aria-label={`الشريحة ${ar(k + 1)} من ${ar(count)}`}
              className={`hero-dot${k === idx ? " on" : ""}`}
              onClick={() => go(k)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
