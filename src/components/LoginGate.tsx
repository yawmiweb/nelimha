"use client";
import { useEffect, useState } from "react";
import { BrandSplash } from "./BootSplash";

/**
 * مستخدم عامل دخول مش لازم يشوف فورم الدخول أبدًا. بنسأل السيرفر سؤال صغير
 * قبل ما نعرض الفورم: لو فيه جلسة بنحوّله، ولو مفيش بنعرض الفورم.
 */
export function LoginGate({ children }: { children: React.ReactNode }) {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/whoami", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { in?: boolean }) => {
        if (!alive) return;
        if (d.in) { window.location.replace("/app"); return; }
        setChecking(false);
      })
      .catch(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, []);

  return (
    <>
      <div style={{ visibility: checking ? "hidden" : "visible" }}>{children}</div>
      {checking ? <BrandSplash /> : null}
    </>
  );
}
