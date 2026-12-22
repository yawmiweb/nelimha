"use client";
import { useEffect, useState } from "react";
import { ar } from "@/lib/format";

/**
 * تاريخ شريط التنبيه. بيتحسب في المتصفح بعد الترطيب، لأن السيرفر ممكن يكون
 * في توقيت مختلف، وده كان بيعمل اختلاف بين اللي اترسم واللي في المتصفح.
 */
const FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long" });

export function AlertDate() {
  const [label, setLabel] = useState("");
  useEffect(() => { setLabel(ar(FMT.format(new Date()))); }, []);
  return <span className="alert-date">{label}</span>;
}
