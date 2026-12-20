"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "@/components/icons";

/** زرار المفضلة: بيحفظ الكورس في حساب الطالب ويرجع الحالة من السيرفر. */
export function FavoriteButton({ courseId, initial }: { courseId: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const toggle = () => {
    setErr("");
    start(async () => {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error ?? "تعذر الحفظ"); return; }
      setOn(!!data.added);
      // الصفحة اللي بتعرض القايمة (المفضلة) لازم تعيد القراءة من السيرفر.
      router.refresh();
    });
  };
  return (
    <span className="row gap-6">
      <button type="button" className={`btn btn-sm ${on ? "btn-primary" : "btn-outline"}`} onClick={toggle} disabled={pending} aria-pressed={on}>
        <Heart size={15} fill={on ? "currentColor" : "none"} /> {on ? "في المفضلة" : "أضف للمفضلة"}
      </button>
      {err ? <span className="xs" style={{ color: "var(--danger)" }}>{err}</span> : null}
    </span>
  );
}
