"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Alert } from "@/components/ui";
import { takeResult } from "@/lib/result-flash";

type Item = { message: string; tone: "success" | "danger" | "warn" | "info" };

/**
 * نتيجة الأكشن بتتسجّل في كوكي، والشل بيفضل مركّب بين الصفحات فمش بيتعاد رسمه
 * مع كل تنقل. عشان كده بنسأل عن النتيجة بعد أي إرسال فورم (وبعد أي تنقل)،
 * والرسالة بتظهر مرة واحدة وبتتمسح من الكوكي أول ما تتقري.
 */
export function ResultFlash() {
  const pathname = usePathname();
  const [item, setItem] = useState<Item | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const v = await takeResult();
        if (alive && v) { setItem(v); return true; }
      } catch { /* الشبكة قاطعة، مفيش نتيجة نعرضها */ }
      return false;
    };
    const startPolling = () => {
      if (timer.current) window.clearInterval(timer.current);
      let tries = 0;
      timer.current = window.setInterval(async () => {
        tries += 1;
        const found = await check();
        if (found || tries >= 8) {
          if (timer.current) window.clearInterval(timer.current);
          timer.current = null;
        }
      }, 500);
    };
    void check();
    const onSubmit = () => startPolling();
    document.addEventListener("submit", onSubmit, true);
    return () => {
      alive = false;
      document.removeEventListener("submit", onSubmit, true);
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
    };
  }, [pathname]);

  if (!item) return null;
  return (
    <div style={{ marginBottom: 14 }}>
      <Alert tone={item.tone}>{item.message}</Alert>
    </div>
  );
}
