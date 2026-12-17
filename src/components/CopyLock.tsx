"use client";

import { useEffect } from "react";

/**
 * قفل النسخ على مستوى الموقع كله.
 *
 * اللي بيتقفل: تحديد النص، القائمة اليمنى، النسخ والقص، السحب، وقائمة الضغط
 * الطويل على الموبايل — على النصوص العادية (عناوين، وصف، أسعار، محتوى الكورسات).
 *
 * اللي بيفضل شغال زي ما هو: كل input و textarea و contenteditable ومربع البحث،
 * وأي حاجة معلّم عليها data-copyable (كود، رقم، مرجع بنسلّمه للطالب).
 * الحاجات دي بتتسيبه لأن كسرها بيخلي المنصة نفسها مش شغالة.
 */
const EXEMPT = "input, textarea, select, [contenteditable='true'], [contenteditable=''], [data-copyable]";

function exempt(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(el.closest(EXEMPT));
}

export function CopyLock() {
  useEffect(() => {
    const stopIfProse = (e: Event) => {
      if (exempt(e.target)) return;
      e.preventDefault();
    };
    const noSelect = (e: Event) => {
      if (exempt(e.target)) return;
      e.preventDefault();
    };

    document.addEventListener("contextmenu", stopIfProse);
    document.addEventListener("copy", stopIfProse);
    document.addEventListener("cut", stopIfProse);
    document.addEventListener("dragstart", stopIfProse);
    document.addEventListener("selectstart", noSelect);
    return () => {
      document.removeEventListener("contextmenu", stopIfProse);
      document.removeEventListener("copy", stopIfProse);
      document.removeEventListener("cut", stopIfProse);
      document.removeEventListener("dragstart", stopIfProse);
      document.removeEventListener("selectstart", noSelect);
    };
  }, []);

  return null;
}
