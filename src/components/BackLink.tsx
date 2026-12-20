"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "@/components/icons";

/**
 * زرار رجوع موحّد للصفحات الفرعية: بيرجع للصفحة اللي جيت منها، ولو مفيش تاريخ
 * بيروح للمسار الاحتياطي. مش بيعتمد على زرار المتصفح.
 */
export function BackLink({ fallback = "/app", label = "رجوع" }: { fallback?: string; label?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      <ArrowRight size={16} /> {label}
    </button>
  );
}
