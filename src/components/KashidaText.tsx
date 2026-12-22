"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { bodyKashida, displayKashida } from "@/lib/kashida";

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
const HAS_AR_DIGIT = /[\u0660-\u0669]/;
// اسم المنصة بالتشكيل في اللابلز الصغيرة بيتقري غلط، فبيتكتب من غير تشكيل.
// العناوين الكبيرة (h1/h2...) بتسيب تشكيلها زي ما هو.
// (اتشال) اسم المنصة كان بيتكتب من غير تشكيل في الجسم، بقى بيفضل زي ما هو.
const SKIP = "script,style,code,pre,textarea,input,select,option,[contenteditable=true],[data-no-kashida],[data-latin-digits],.mono,.acct-id,.acct-id-text";
// أرقام لاتينية في نص عربي بتتحول عربي-هندي، ما عدا: أرقام الهواتف، وأي نص فيه حروف لاتينية
// (أكواد ومعرّفات وروابط)، وأي عنصر متعليم إنه يفضل لاتيني.
const LATIN_DIGIT = /[0-9]/;
const HAS_LATIN_LETTER = /[A-Za-z]/;
const PHONE_LIKE = /^[\s+()\-\d]{8,}$/;
const TO_AR = "0123456789";
function toArabicDigits(v: string): string {
  if (!LATIN_DIGIT.test(v)) return v;
  if (HAS_LATIN_LETTER.test(v)) return v;
  if (PHONE_LIKE.test(v.trim())) return v;
  return v.replace(/[0-9]/g, (d) => TO_AR[Number(d)]);
}
// قرار المالك: التطويل في العناوين الكبيرة بس (عنوان الصفحة وعناوين العرض).
const HEADING = ".page-title,h1.page-title,.display-title,.hero-title,.wordmark";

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
            // الجسم مابيتغيّرش خالص: لا تطويل ولا شيل تشكيل. اسم المنصة بيفضل بتشكيله زي ما الكود كتبه.
            // قرار المالك (22 ديسمبر): المدّة على نصوص المنصة كلها، مش العناوين بس.
            // العناوين بتاخد مدّة على كل كلمة تنفع، وباقي النص على حوالي تلتين الكلمات.
            const base = isHeading ? displayKashida(raw) : bodyKashida(raw);
            // الأرقام بتتساب زي ما الكود كتبها، التحويل ليه مصدر واحد (ar في format).
            const next = base;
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

    // أول تمريرة بعد ما الصفحة تخلص تحميل، مش أثناء الترطيب: تعديل النص قبل ما
    // React يخلص بيتقري اختلاف بين السيرفر والمتصفح (خطأ 418) وبيعيد بناء الشجرة.
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
