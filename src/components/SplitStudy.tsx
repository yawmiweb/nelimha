"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Columns2, FileText, Maximize2, Minimize2, PlayCircle } from "@/components/icons";
import { PlatformPlayer, type Chapter } from "@/components/PlatformPlayer";
import { PdfReader } from "@/components/PdfReader";
import { clearPdfPageAction, deletePdfNoteAction, savePdfNoteAction } from "@/app/app/student/pdf-actions";
import type { PdfNote } from "@/lib/pdf-notes";
import type { PlayerSource } from "@/components/playerAdapters";

export type SplitOption = {
  id: string; title: string; kind: "video" | "pdf"; typeLabel: string; lecture: string; locked: boolean;
};

export type SplitPane =
  | { kind: "none" }
  | { kind: "video"; itemId: string; title: string; source: PlayerSource | null; startAt: number; chapters: Chapter[]; durationHint: number }
  | { kind: "pdf"; itemId: string; title: string; assetId: string | null; pageCount: number | null; notes: PdfNote[] };

/**
 * الشاشة المقسومة: الفيديو والملف جانب بعض، والمقسم بينهم بيتسحب بالماوس
 * (أو بلوحة المفاتيح). النسبة بتتحفظ على الجهاز لكل كورس، والموبايل بيقلب
 * لتبويبين واحد في المرة.
 */
export function SplitStudy({
  courseId, courseTitle, options, initialA, initialB, paneA, paneB, hasVideo, hasFile, skin = "default", layout = "clean",
}: {
  courseId: string; courseTitle: string; options: SplitOption[];
  initialA: string; initialB: string; paneA: SplitPane; paneB: SplitPane;
  hasVideo: boolean; hasFile: boolean; skin?: "default" | "cinema" | "paper"; layout?: "clean" | "cinema" | "study";
}) {
  const router = useRouter();
  const storeKey = `split:${courseId}`;
  const [pct, setPct] = useState(50);
  const [solo, setSolo] = useState<"a" | "b" | null>(null);
  const [mobileTab, setMobileTab] = useState<"a" | "b">("a");
  const wrap = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  // النسبة المحفوظة من آخر مرة لنفس الكورس.
  useEffect(() => {
    const raw = Number(localStorage.getItem(storeKey) ?? "");
    if (raw >= 25 && raw <= 75) setPct(raw);
  }, [storeKey]);
  const savePct = (v: number) => {
    const clean = Math.max(25, Math.min(75, Math.round(v)));
    setPct(clean);
    try { localStorage.setItem(storeKey, String(clean)); } catch {}
  };

  const onMove = (clientX: number) => {
    const box = wrap.current?.getBoundingClientRect();
    if (!box || !box.width) return;
    // RTL: القسم الأول (a) على اليمين، فالنسبة بتتحسب من اليمين.
    savePct(((box.right - clientX) / box.width) * 100);
  };

  useEffect(() => {
    const move = (e: MouseEvent) => { if (dragging.current) { e.preventDefault(); onMove(e.clientX); } };
    const up = () => { dragging.current = false; document.body.style.userSelect = ""; };
    const touch = (e: TouchEvent) => { if (dragging.current && e.touches[0]) onMove(e.touches[0].clientX); };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    window.addEventListener("touchmove", touch, { passive: true });
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchmove", touch);
      window.removeEventListener("touchend", up);
    };
  });

  const go = (next: { a?: string; b?: string }) => {
    const a = next.a ?? initialA;
    const b = next.b ?? initialB;
    router.replace(`/app/student/courses/${courseId}/split?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
  };

  const usable = useMemo(() => options.filter((o) => !o.locked), [options]);

  const paneHead = (side: "a" | "b", pane: SplitPane, value: string) => (
    <div className="split-head">
      <span className="split-side">{side === "a" ? "الشاشة اليمين" : "الشاشة الشمال"}</span>
      <select
        className="input split-select"
        value={value}
        onChange={(e) => go(side === "a" ? { a: e.target.value } : { b: e.target.value })}
        aria-label={side === "a" ? "اختار عنصر الشاشة اليمين" : "اختار عنصر الشاشة الشمال"}
      >
        {!value ? <option value="">اختار عنصر</option> : null}
        {options.map((o) => {
          // لو العنوان نفسه فيه نوع العنصر مش بنكرره في القايمة.
          const dup = (o.kind === "pdf" && /PDF|ملف/i.test(o.title)) || (o.kind === "video" && /فيديو/i.test(o.title));
          return (
            <option key={o.id} value={o.id} disabled={o.locked}>
              {o.title}{dup ? "" : ` · ${o.typeLabel}`}{o.locked ? " (مقفول)" : ""}
            </option>
          );
        })}
      </select>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => setSolo(solo === side ? null : side)}
        title={solo === side ? "رجّع الشاشتين" : "وسّع الشاشة دي"}
      >
        {solo === side ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        {solo === side ? "رجّع الشاشتين" : "وسّع"}
      </button>
    </div>
  );

  const body = (pane: SplitPane) => {
    if (pane.kind === "none") {
      return (
        <div className="split-empty">
          <Columns2 size={22} />
          <p className="small muted">مفيش عنصر في الشاشة دي لسه. اختار من القايمة فوق، أو افتح الشاشة المقسومة من صفحة المحاضرة.</p>
        </div>
      );
    }
    if (pane.kind === "video") {
      return (
        <div className="split-media">
          <PlatformPlayer
            source={pane.source}
            title={pane.title}
            startAt={pane.startAt}
            chapters={pane.chapters}
            courseId={courseId}
            nodeId={pane.itemId}
            durationHint={pane.durationHint}
            skin={skin}
            layout={layout}
          />
        </div>
      );
    }
    if (!pane.assetId) {
      return <div className="split-empty"><p className="small muted">الملف ده لسه مترفعش.</p></div>;
    }
    return (
      <div className="split-doc">
        <PdfReader
          assetId={pane.assetId}
          title={pane.title}
          pageCount={pane.pageCount}
          initialNotes={pane.notes}
          initialMode="draw"
          onAdd={savePdfNoteAction}
          onDelete={deletePdfNoteAction}
          onClearPage={clearPdfPageAction}
        />
      </div>
    );
  };

  const bothEmpty = paneA.kind === "none" && paneB.kind === "none";

  return (
    <div className="split-page">
      <div className="split-top">
        <div className="stack gap-2">
          <h1 className="split-title">الشاشة المقسومة</h1>
          <p className="xs muted">{courseTitle} · الفيديو والملف جانب بعض، وكل شاشة بتتوسّع وتقفل من غير ما تسيب التانية.</p>
        </div>
        <div className="split-tabs" role="tablist" aria-label="اختار الشاشة">
          <button type="button" role="tab" aria-selected={mobileTab === "a"} className={`split-tab ${mobileTab === "a" ? "is-on" : ""}`} onClick={() => setMobileTab("a")}>
            <PlayCircle size={14} /> اليمين
          </button>
          <button type="button" role="tab" aria-selected={mobileTab === "b"} className={`split-tab ${mobileTab === "b" ? "is-on" : ""}`} onClick={() => setMobileTab("b")}>
            <FileText size={14} /> الشمال
          </button>
        </div>
      </div>

      {!hasVideo && !hasFile ? (
        <div className="card card-pad stack gap-8">
          <p className="small">الكورس ده مفيش فيه فيديو ولا ملف يفتحوا في شاشة مقسومة لسه.</p>
          <Link className="btn btn-outline btn-sm" href={`/app/student/courses/${courseId}`}>رجوع للكورس</Link>
        </div>
      ) : (
        <>
          {!hasFile ? (
            <div className="split-note">
              الكورس ده فيه فيديو من غير ملفات، فالشاشة التانية فاضية. أول ما المدرس يرفع ملف، هتلاقيه في القايمة.
            </div>
          ) : null}
          {!hasVideo ? (
            <div className="split-note">
              الكورس ده فيه ملفات من غير فيديو، فالشاشة التانية فاضية. أول ما المدرس يرفع فيديو، هتلاقيه في القايمة.
            </div>
          ) : null}
          <div
            ref={wrap}
            className={`split ${solo === "a" ? "hide-b" : ""} ${solo === "b" ? "hide-a" : ""}`}
            data-active={mobileTab}
            style={{ ["--split-a" as any]: `${solo === "a" ? 100 : solo === "b" ? 0 : pct}%` }}
          >
            <section className="split-pane split-pane-a" aria-label="الشاشة اليمين">
              {paneHead("a", paneA, initialA)}
              {body(paneA)}
            </section>
            <div
              className="split-bar"
              role="separator"
              aria-orientation="vertical"
              aria-label="اسحب لتوسيع شاشة"
              aria-valuenow={pct}
              aria-valuemin={25}
              aria-valuemax={75}
              tabIndex={0}
              onMouseDown={() => { dragging.current = true; document.body.style.userSelect = "none"; }}
              onTouchStart={() => { dragging.current = true; }}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") { e.preventDefault(); savePct(pct - 5); }
                if (e.key === "ArrowLeft") { e.preventDefault(); savePct(pct + 5); }
              }}
            >
              <span className="split-bar-grip" />
            </div>
            <section className="split-pane split-pane-b" aria-label="الشاشة الشمال">
              {paneHead("b", paneB, initialB)}
              {body(paneB)}
            </section>
          </div>
          {bothEmpty ? null : (
            <p className="xs muted split-foot">
              التعليقات على الملف بتتحفظ على حسابك زي أي صفحة، والفيديو بيكمّل من نفس المكان اللي وقفت عنده.
            </p>
          )}
        </>
      )}
    </div>
  );
}
