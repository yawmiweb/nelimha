"use client";
import { Printer } from "@/components/icons";

export function PrintButton() {
  return (
    <button type="button" className="btn primary" onClick={() => window.print()}>
      <Printer size={14} /> حمّل التقرير PDF
    </button>
  );
}
