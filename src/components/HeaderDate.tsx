"use client";
import { useEffect, useState } from "react";
import { ar } from "@/lib/format";

/**
 * تاريخ اليوم في شريط الديسكتوب بس، بتوقيت القاهرة.
 * بيتحسب في المتصفح عشان مايتجمّدش على تاريخ البناء.
 */
const FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  timeZone: "Africa/Cairo",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function HeaderDate() {
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(ar(FMT.format(new Date())));
  }, []);
  return (
    <span className="nav-date" aria-label="تاريخ اليوم">
      {today}
    </span>
  );
}
