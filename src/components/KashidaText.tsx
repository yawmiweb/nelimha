"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { justify, kashida } from "@/lib/kashida";

/**
 * الكشيدة على مستوى المنصة كلها: بتمشي على نصوص الصفحة بعد ما تترسم،
 * العناوين والأزرار واللافتات بتاخد مدّة على كل كلمة تنفع، والنص العادي
 * بياخد مدّة على جزء من الكلمات زي تسوية النص العربي.
 *
 * بتشتغل على الـ DOM بعد الرسم (زي TableCards) لأن النصوص جاية من مكوّنات
 * سيرفر كتير، وبتعيد نفسها لو الصفحة اتغيّرت، وبتشيل أي مدّة قديمة الأول
 * فالنتيجة ثابتة ومش بتتكرر.
 */
const TATWEEL = /\u0640+/g;
const HAS_ARABIC = /[\u0621-\u064A]/;
// الأرقام الهندية اللي جاية من نص متخزّن (اسم كورس، عنوان، ملاحظة) بتتحوّل لاتيني وقت الرسم.
const AR_DIGITS = /[\u0660-\u0669]/g;
const HAS_AR_DIGIT = /[\u0660-\u0669]/;
// اسم المنصة بالتشكيل في اللابلز الصغيرة بيتقري غلط، فبيتكتب من غير تشكيل.
// العناوين الكبيرة (h1/h2...) بتسيب تشكيلها زي ما هو.
const BRAND_MARKED = /ن[\u064B-\u0652\u0670\u0640]*ل[\u064B-\u0652\u0670\u0640]*م[\u064B-\u0652\u0670\u0640]*ه[\u064B-\u0652\u0670\u0640]*ا/g;
const SKIP = "script,style,code,pre,textarea,input,select,option,[contenteditable=true],[data-no-kashida]";
const HEADING = "h1,h2,h3,h4,h5,h6,button,a.btn,.btn,.badge,.label,.pill-soft,.pill-ok,.pill-warn,.page-title,.card-head h3,summary,.tab,.nav-item,.rail-item,.crumb";

export function KashidaText() {
  const pathname = usePathname();

  useEffect(() => {
    let timer: number | undefined;
    let running = false;

    const apply = () => {
      if (running) return;
      running = true;
      try {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const el = node.parentElement;
            if (!el) return NodeFilter.FILTER_REJECT;
            if (el.closest(SKIP)) return NodeFilter.FILTER_REJECT;
            const v = node.nodeValue || "";
            if (!HAS_ARABIC.test(v) && !HAS_AR_DIGIT.test(v)) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          },
        });
        const nodes: Text[] = [];
        while (walker.nextNode()) nodes.push(walker.currentNode as Text);
        for (const node of nodes) {
          // عقدة واحدة مش متوقعة ما توقفش الصفحة كلها
          try {
            const raw = (node.nodeValue || "").replace(TATWEEL, "");
            const isHeading = !!node.parentElement?.closest(HEADING);
            const base = isHeading ? kashida(raw) : justify(raw).replace(BRAND_MARKED, "نلمها");
            const next = base.replace(AR_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660));
            if (next !== node.nodeValue) node.nodeValue = next;
          } catch {}
        }
      } finally {
        running = false;
      }
    };

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, 200);
    };

    apply();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
