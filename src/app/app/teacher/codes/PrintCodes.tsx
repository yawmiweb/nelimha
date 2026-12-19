"use client";
import { Printer } from "lucide-react";

/** طباعة الكودات: المتصفح بيطبع الصفحة، والأنماط بتخفي الفورم والقوايم وقت الطباعة. */
export function PrintCodes() {
  return (
    <>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
        <Printer size={14} /> اطبع الكودات
      </button>
      <style>{`@media print {
        .rail, .topbar, .card:first-of-type, form, .btn { display: none !important; }
        .card { box-shadow: none !important; border: 0 !important; }
        .soft-panel { break-inside: avoid; border: 1px solid #ddd; }
      }`}</style>
    </>
  );
}
