"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ClipboardList, PlayCircle, Sparkles, X, ArrowLeft, ChevronRight, ChevronLeft } from "@/components/icons";

export type DayEvent = {
  id: string;
  title: string;
  /** واجب | محاضرة | مناسبة */
  kind: "task" | "lecture" | "event";
  label: string;
  time: string | null;
  course: string;
  href: string;
  note?: string;
};

export type DayCell = { key: string; num: number; inMonth: boolean; isToday: boolean; events: DayEvent[] };

const KIND_ICON = { task: ClipboardList, lecture: PlayCircle, event: Sparkles };
const KIND_CLASS = { task: "k-task", lecture: "k-lecture", event: "k-event" };

export default function CalendarGrid({ cells, monthLabel, weekNames, prevHref, nextHref, todayHref, legend }: {
  cells: DayCell[];
  monthLabel: string;
  weekNames: { full: string; short: string }[];
  prevHref: string;
  nextHref: string;
  todayHref: string;
  legend: { kind: "task" | "lecture" | "event"; label: string }[];
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  // الشيت بيتعرض في body، مش جوّه الكارت: أي transform على الأب بيكسر position:fixed.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const selected = cells.find((c) => c.key === openKey) ?? null;

  useEffect(() => {
    if (!openKey) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenKey(null); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [openKey]);

  return (
    <div className="calwrap">
      <div className="calhead">
        <Link href={prevHref} className="cal-nav" aria-label="الشهر السابق"><ChevronRight size={18} aria-hidden /></Link>
        <div className="cal-title">
          <span>{monthLabel}</span>
          <Link href={todayHref} className="cal-today-btn">النهارده</Link>
        </div>
        <Link href={nextHref} className="cal-nav" aria-label="الشهر التالي"><ChevronLeft size={18} aria-hidden /></Link>
      </div>

      <div className="calweek">
        {weekNames.map((w) => (
          <span key={w.full}><span className="wk-full">{w.full}</span><span className="wk-short">{w.short}</span></span>
        ))}
      </div>

      <div className="calgrid">
        {cells.map((c) => {
          const shown = c.events.slice(0, 3);
          const extra = c.events.length - shown.length;
          const tip = c.events.length ? c.events.map((e) => e.title).join(" · ") : "";
          return (
            <button
              key={c.key}
              type="button"
              className={`calcell${c.inMonth ? "" : " out"}${c.isToday ? " today" : ""}${c.events.length ? " has" : ""}`}
              onClick={() => setOpenKey(c.key)}
              title={tip || undefined}
              aria-label={`${c.num}${c.events.length === 1 ? "، حدث واحد" : c.events.length === 2 ? "، حدثان" : c.events.length ? `، ${c.events.length} أحداث` : ""}`}
            >
              <span className="calnum">{c.num}</span>
              <span className="calmarks">
                {shown.map((e, i) => (
                  <span key={`${e.id}-${i}`} className={`caldot ${KIND_CLASS[e.kind]}`} />
                ))}
                {extra > 0 ? <span className="calmore">+{extra}</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="callegend">
        {legend.map((l) => {
          const Icon = KIND_ICON[l.kind];
          return <span key={l.kind} className="callegend-i"><Icon size={14} /> {l.label}</span>;
        })}
      </div>

      {mounted && selected ? createPortal(
        <div className="calsheet-scrim" onClick={() => setOpenKey(null)}>
          <div className="calsheet" role="dialog" aria-modal="true" aria-label={`أحداث ${selected.num}`} onClick={(e) => e.stopPropagation()}>
            <div className="calsheet-head">
              <div>
                <span className="calsheet-day">{selected.num} {monthLabel}</span>
                <span className="xs muted">{selected.events.length === 1 ? "حدث واحد" : selected.events.length === 2 ? "حدثان" : selected.events.length ? `${selected.events.length} أحداث` : "مفيش أحداث"}</span>
              </div>
              <button type="button" className="calsheet-x" onClick={() => setOpenKey(null)} aria-label="إغلاق"><X size={18} /></button>
            </div>
            {selected.events.length === 0 ? (
              <div className="calsheet-empty">
                <CalendarDays size={22} />
                <span className="strong">اليوم ده فاضي</span>
                <span className="xs muted">مفيش محاضرة ولا واجب ولا مناسبة في اليوم ده.</span>
              </div>
            ) : (
              <div className="calsheet-list">
                {selected.events.map((e, i) => {
                  const Icon = KIND_ICON[e.kind];
                  return (
                    <div key={`${e.id}-${i}`} className={`calrow ${KIND_CLASS[e.kind]}`}>
                      <span className="calrow-ico"><Icon size={18} /></span>
                      <div className="calrow-body">
                        <div className="calrow-top">
                          <span className="calrow-kind">{e.label}</span>
                          {e.time ? <span className="calrow-time">{e.time}</span> : null}
                        </div>
                        <span className="calrow-title">{e.title}</span>
                        {e.course ? <span className="xs muted">{e.course}</span> : null}
                        {e.note ? <span className="calrow-note">{e.note}</span> : null}
                      </div>
                      {e.href ? (
                        <Link href={e.href} className="calrow-go" aria-label={`افتح ${e.title}`}><ArrowLeft size={16} /></Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
