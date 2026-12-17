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
  line: string;
  cta: string;
  href: string;
  art: CoverVariant;
};

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: "all-here",
    title: "كل اللي بتدور عليه هتلاقيه هنا، ومع أفضل المدرسين.",
    line: "محاضرات، واجبات، وامتحانات، ومتابعة لشغلك.",
    cta: "افتح كورساتي",
    href: "/app/student/courses",
    art: "home",
  },
  {
    id: "teachers",
    title: "مدرسك اللي تختاره، وكورسه كامل عندك.",
    line: "كل محاضرة بملفاتها، وكل واجب بيتصحح، وكل امتحان بنتيجته.",
    cta: "شوف المدرسين",
    href: "/teachers",
    art: "teachers",
  },
  {
    id: "plans",
    title: "خطتك بتفتح كورساتك، على قد اللي انت عايزه.",
    line: "اختار الخطة اللي على مقاسك، وافتح كورساتك على طول.",
    cta: "شوف الخطط",
    href: "/app/student/subscribe",
    art: "plans",
  },
  {
    id: "progress",
    title: "شوف انت واقف فين، من غير ما تحسب حاجة.",
    line: "نسبة تقدمك في كل كورس، ودرجاتك، ونقاطك، كله محسوب لوحده.",
    cta: "شوف تقدمي",
    href: "/app/student/results",
    art: "progress",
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
        onTouchEnd={(e) => {
          if (startX.current === null) return;
          const dx = e.changedTouches[0].clientX - startX.current;
          startX.current = null;
          if (dx < -40) go(idx + 1);
          else if (dx > 40) go(idx - 1);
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
                <h2 className="pcover-title">{s.title}</h2>
                <p className="pcover-line">{s.line}</p>
                <Link href={s.href} className="pcover-cta" tabIndex={k === idx ? 0 : -1}>
                  {s.cta}
                </Link>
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
