"use client";
import { Printer } from "@/components/icons";

/** طباعة الكودات: المتصفح بيطبع الصفحة، والأنماط بتخفي الفورم والقوايم وقت الطباعة. */
export function PrintCodes() {
  return (
    <>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
        <Printer size={14} /> اطبع الكودات
      </button>
      <style>{`@media print {
        @page { margin: 12mm; }
        .rail, .appbar, .mobile-nav, .kpi-compact, .no-print, form, .codes-tabs, .btn, .page-head { display: none !important; }
        .codes-grid { display: block !important; }
        .card { box-shadow: none !important; border: 0 !important; width: 100% !important; }
        .card-head { border-bottom: 1px solid #ddd; padding-bottom: 6px; margin-bottom: 8px; }
        .codes-table { width: 100% !important; font-size: 12px; }
        .codes-table tr { break-inside: avoid; }
        .copyable { border: 0 !important; background: transparent !important; padding: 0 !important; }
        .codes-log, .codes-log-list, details[open] .codes-log-list { display: none !important; }
        .copyable svg { display: none !important; }
        .codes-table th:last-child, .codes-table td:last-child { display: none !important; }
      }`}</style>
    </>
  );
}
