"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "@/components/icons";
import { ar, fmtDate } from "@/lib/format";

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
// حروف أيام الأسبوع كما تُكتب في التقويم المصري: السبت أول الأسبوع
const DAY_INITIALS = ["س", "ح", "ن", "ث", "ر", "خ", "ج"];

function toIso(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function parseIso(v?: string | null) {
  if (!v) return null;
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * حقل تاريخ بواجهة المنصة: الزر بيعرض التاريخ بالعربي («26 نوفمبر 2026»)،
 * والاختيار من تقويم عربي بأرقام عربية-هندية. مفيش mm/dd/yyyy من المتصفح.
 */
export function DateField({
  name, defaultValue, placeholder = "اختار تاريخ", withTime = false, label,
}: { name: string; defaultValue?: string | null; placeholder?: string; withTime?: boolean; label?: string }) {
  const initial = parseIso(defaultValue);
  const [value, setValue] = useState<string>(initial ? toIso(initial) : "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<{ y: number; m: number }>(() => {
    const d = initial ?? new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  // اللوحة بتتزق جوه الشاشة لو خرجت من أي جنب (على الموبايل بتحصل كتير)
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = panel.current;
      if (!el) return;
      el.style.transform = "";
      const r = el.getBoundingClientRect();
      const gutter = 8;
      let dx = 0;
      if (r.left < gutter) dx = gutter - r.left;
      else if (r.right > window.innerWidth - gutter) dx = window.innerWidth - gutter - r.right;
      if (dx) el.style.transform = `translateX(${dx}px)`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, view]);

  const grid = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const startPad = first.getDay(); // 0 = الأحد
    const pad = (startPad + 1) % 7; // التقويم عندنا يبدأ بالسبت
    const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < pad; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(view.y, view.m, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [view]);

  const today = toIso(new Date());
  const shown = value ? fmtDate(value) : placeholder;

  return (
    <div className="datefield" ref={root}>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        className={`datefield-btn${value ? "" : " is-empty"}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label ?? placeholder}
      >
        <CalendarDays size={15} aria-hidden />
        <span>{shown}</span>
      </button>
      {open ? (
        <div className="datefield-panel" ref={panel} role="dialog" aria-label={label ?? placeholder}>
          <div className="datefield-head">
            <button type="button" className="datefield-nav" aria-label="الشهر السابق" onClick={() => setView((v) => (v.m === 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m: v.m - 1 }))}>
              <ChevronRight size={16} aria-hidden />
            </button>
            <span className="datefield-month">{MONTHS[view.m]}<span className="datefield-year">{ar(view.y)}</span></span>
            <button type="button" className="datefield-nav" aria-label="الشهر التالي" onClick={() => setView((v) => (v.m === 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m: v.m + 1 }))}>
              <ChevronLeft size={16} aria-hidden />
            </button>
          </div>
          <div className="datefield-grid datefield-days">
            {DAY_INITIALS.map((d) => <span key={d} className="datefield-dow">{d}</span>)}
          </div>
          <div className="datefield-grid">
            {grid.map((d, i) => d ? (
              <button
                key={i}
                type="button"
                className={`datefield-day${toIso(d) === value ? " is-selected" : ""}${toIso(d) === today ? " is-today" : ""}`}
                onClick={() => { setValue(toIso(d)); setOpen(false); }}
              >
                {ar(d.getDate())}
              </button>
            ) : <span key={i} />)}
          </div>
          <div className="datefield-foot">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setValue(""); setOpen(false); }}>
              <X size={13} aria-hidden /> مسح
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const t = new Date(); setView({ y: t.getFullYear(), m: t.getMonth() }); setValue(today); setOpen(false); }}>
              النهارده
            </button>
          </div>
          {withTime ? <p className="datefield-note xs muted">الوقت بيتحدد من إعدادات الكورس.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
