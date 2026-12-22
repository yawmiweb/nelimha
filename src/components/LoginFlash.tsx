"use client";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui";
import { FieldValidation } from "@/components/FieldValidation";

type Flash = { error?: string; errs?: Record<string, string>; id?: string; next?: string };

/**
 * رسايل الدخول بتتقرا من الكوكي في المتصفح بدل السيرفر، عشان صفحة الدخول
 * تبقى ملف ثابت يتقدم من الكاش ومحتاجش تنفيذ على السيرفر كل مرة.
 */
function readFlash(): Flash {
  if (typeof document === "undefined") return {};
  const row = document.cookie.split("; ").find((c) => c.startsWith("nelimha_auth_flash="));
  let out: Flash = {};
  if (row) {
    try { out = JSON.parse(decodeURIComponent(row.slice("nelimha_auth_flash=".length))) as Flash; } catch { out = {}; }
  }
  const next = new URLSearchParams(window.location.search).get("next");
  if (next) out.next = next;
  return out;
}

export function LoginFlash() {
  // القراءة وقت الرسم، قبل أي تأثير، لأن FieldValidation بيمسح الكوكي أول ما يشتغل.
  const [flash] = useState<Flash>(() => readFlash());

  useEffect(() => {
    if (flash.id) {
      const el = document.querySelector<HTMLInputElement>('input[name="identifier"]');
      if (el) el.value = flash.id;
    }
    if (flash.next) {
      const el = document.querySelector<HTMLInputElement>('input[name="next"]');
      if (el) el.value = flash.next;
    }
  }, [flash]);

  return (
    <>
      {flash.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{flash.error}</Alert></div> : null}
      <FieldValidation initialErrors={flash.errs ?? {}} clearFlash />
    </>
  );
}
