"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, ChevronLeft, Eraser, Highlighter, PenLine, Trash2 } from "@/components/icons";
import type { PdfNote } from "@/lib/pdf-notes";

type Point = [number, number];

/**
 * عارض PDF بقلم وتظليل. الصفحة بتتجي من السيرفر كصورة مرسومة بـ poppler
 * (`/api/pdf-page/...`)، مش بجليفات pdf.js، عشان ملفات العربية المتولّدة من
 * Chromium بتطلع في pdf.js حروفها مقلوبة، وpoppler بيرسمها صح. يعني اللي
 * الطالب بيشوفه هو نفس اللي أي قارئ PDF بيشوفه.
 * وفوق الصورة canvas للرسم، والإحداثيات نسبة (0 إلى 1) فالتعليق بيرجع في نفس
 * مكانه على أي شاشة، وكل خط بيتحفظ على السيرفر أول ما القلم يتشال.
 */
export function PdfAnnotator({
  assetId, title, pageCount, initialNotes, onAdd, onDelete, onClearPage, full = false,
}: {
  assetId: string;
  title: string;
  pageCount?: number | null;
  initialNotes: PdfNote[];
  onAdd: (input: { assetId: string; page: number; kind: "pen" | "highlight"; color: string; width: number; points: Point[] }) => Promise<{ id?: string; error?: string }>;
  onDelete: (noteId: string) => Promise<{ ok?: boolean }>;
  onClearPage: (assetId: string, page: number) => Promise<{ ok?: boolean }>;
  full?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layerRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(pageCount ?? 0);
  const [notes, setNotes] = useState<PdfNote[]>(initialNotes);
  const [tool, setTool] = useState<"pen" | "highlight">("pen");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // التكبير في وضع الصفحة الكاملة: 100% = الصفحة تاخد عرض المساحة كلها.
  const [zoom, setZoom] = useState(100);

  // عدد الصفحات الحقيقي من الملف نفسه (pdfinfo). رقم قاعدة البيانات تقدير أولي
  // للعرض بس، ممكن يكون قديم أو غلط، والتنقل لازم يمشي على عدد الملف الفعلي.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/pdf-page/${assetId}/info`);
        const data = await res.json();
        if (alive && Number(data?.pages) > 0) setTotal(Number(data.pages));
      } catch {}
    })();
    return () => { alive = false; };
  }, [assetId, pageCount]);

  // رسم صفحة واحدة: الصورة بتيجي من السيرفر، والكانفس بياخد مقاسها الطبيعي.
  const draw = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setLoading(true);
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("load"));
      img.src = `/api/pdf-page/${assetId}/${page}`;
    }).catch(() => {
      setError("مش قادر أفتح الصفحة دي. جرّب تحديث الصفحة.");
      setLoading(false);
      throw new Error("load");
    });
    const w = img.naturalWidth || 909;
    const h = img.naturalHeight || 1286;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    }
    const layer = layerRef.current;
    if (layer) { layer.width = w; layer.height = h; }
    setSize({ w, h });
    setError(null);
    setLoading(false);
  }, [assetId, page]);

  useEffect(() => { void draw().catch(() => {}); }, [draw]);

  const paint = useCallback(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const ctx = layer.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, layer.width, layer.height);
    for (const n of notes.filter((x) => x.page === page)) stroke(ctx, n.points, n.kind, n.color, n.width, layer.width, layer.height);
  }, [notes, page]);

  useEffect(() => { paint(); }, [paint, size]);

  function stroke(ctx: CanvasRenderingContext2D, points: Point[], kind: string, color: string, width: number, w: number, h: number) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = kind === "highlight" ? hexA(color, 0.32) : color;
    ctx.lineWidth = kind === "highlight" ? Math.max(width * 5, 14) : width;
    ctx.moveTo(points[0][0] * w, points[0][1] * h);
    for (const pt of points.slice(1)) ctx.lineTo(pt[0] * w, pt[1] * h);
    ctx.stroke();
  }

  function hexA(hex: string, alpha: number) {
    const v = hex.replace("#", "");
    const r = parseInt(v.slice(0, 2), 16), g = parseInt(v.slice(2, 4), 16), b = parseInt(v.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  const points = useRef<Point[]>([]);

  const localPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)), Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))];
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || error) return;
    drawing.current = true;
    points.current = [localPoint(e)];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    points.current.push(localPoint(e));
    const layer = layerRef.current;
    const ctx = layer?.getContext("2d");
    if (!layer || !ctx) return;
    ctx.clearRect(0, 0, layer.width, layer.height);
    for (const n of notes.filter((x) => x.page === page)) stroke(ctx, n.points, n.kind, n.color, n.width, layer.width, layer.height);
    stroke(ctx, points.current, tool, tool === "highlight" ? "#f4c430" : "#6d3fe0", tool === "highlight" ? 3 : 3, layer.width, layer.height);
  };

  const end = async () => {
    if (!drawing.current) return;
    drawing.current = false;
    const pts = points.current;
    points.current = [];
    if (pts.length < 2) return;
    const kind = tool;
    const color = kind === "highlight" ? "#f4c430" : "#6d3fe0";
    const optimistic: PdfNote = { id: `tmp_${Date.now()}`, asset_id: assetId, page, kind, color, width: 3, points: pts };
    setNotes((n) => [...n, optimistic]);
    const res = await onAdd({ assetId, page, kind, color, width: 3, points: pts });
    if (res?.id) setNotes((n) => n.map((x) => (x.id === optimistic.id ? { ...x, id: res.id! } : x)));
    else if (res?.error) setNotes((n) => n.filter((x) => x.id !== optimistic.id));
  };

  const undo = async () => {
    const mine = notes.filter((n) => n.page === page);
    const last = mine[mine.length - 1];
    if (!last) return;
    setNotes((n) => n.filter((x) => x.id !== last.id));
    await onDelete(last.id);
  };

  const clearPage = async () => {
    setNotes((n) => n.filter((x) => x.page !== page));
    await onClearPage(assetId, page);
  };

  return (
    <div className={`card pdfa${full ? " pdfa-full" : ""}`}>
      <div className="card-head">
        <span className="row gap-8"><PenLine size={16} /> <span className="strong small">{title}</span></span>
        <span className="row gap-6">
          <button type="button" className={`btn btn-sm ${tool === "pen" ? "btn-primary" : "btn-outline"}`} onClick={() => setTool("pen")} aria-pressed={tool === "pen"}>
            <PenLine size={14} /> قلم
          </button>
          <button type="button" className={`btn btn-sm ${tool === "highlight" ? "btn-primary" : "btn-outline"}`} onClick={() => setTool("highlight")} aria-pressed={tool === "highlight"}>
            <Highlighter size={14} /> تظليل
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={undo}><Eraser size={14} /> امسح آخر خط</button>
          <button type="button" className="btn btn-danger-soft btn-sm" onClick={clearPage}><Trash2 size={14} /> امسح الصفحة</button>
          {full ? (
            <span className="pdfa-zoom">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoom((z) => Math.max(100, z - 25))} disabled={zoom <= 100} aria-label="تصغير">−</button>
              <span className="small mono">{zoom}%</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoom((z) => Math.min(300, z + 25))} disabled={zoom >= 300} aria-label="تكبير">+</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setZoom(100)} disabled={zoom === 100}>ملء العرض</button>
            </span>
          ) : null}
        </span>
      </div>
      <div className="pdfa-stage">
        {loading ? <span className="pdfa-note">بيحمّل الملف…</span> : null}
        {error ? <span className="pdfa-note">{error}</span> : null}
        <div className="pdfa-pages" style={{ display: loading || error ? "none" : "block", width: full ? `${zoom}%` : undefined }}>
          <canvas ref={canvasRef} className="pdfa-canvas" />
          <canvas
            ref={layerRef}
            className="pdfa-layer"
            style={{ width: "100%", height: "100%" }}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
          />
        </div>
      </div>
      <div className="card-body row between wrap gap-8">
        <span className="row gap-6">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label="الصفحة السابقة">
            <ChevronRight size={14} /> السابقة
          </button>
          <span className="small">صفحة {page} من {total || "غير محدد"}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setPage((p) => Math.min(total || p, p + 1))} disabled={!total || page >= total} aria-label="الصفحة التالية">
            التالية <ChevronLeft size={14} />
          </button>
        </span>
        <span className="xs muted">الرسم بيتحفظ لوحده على حسابك، مفيش حد تاني بيشوفه.</span>
      </div>
    </div>
  );
}
