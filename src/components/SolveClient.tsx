"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stem } from "@/components/Stem";
import { createPortal } from "react-dom";
import { keyAr } from "@/lib/format";
import { Pct } from "@/components/ui";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Maximize2, Minus, Plus, Timer, X } from "@/components/icons";
import { countN, ar } from "@/lib/format";

export interface SolveQuestion {
  id: string; position: number; type: string; options: string[];
  pages: { assetId: string }[]; stem: string | null; points: number; selected: string[];
  manual?: boolean; answerAssetId?: string | null; answerImages?: string[]; answerText?: string | null; shownNo?: number;
}
export interface SolveProps {
  attemptId: string; title: string; template: string; kind?: string; questions: SolveQuestion[];
  startedAt: string; timeLimitMin: number | null; multiSelect?: boolean;
}

const LETTERS = ["a", "b", "c", "d", "e", "f"];

export function SolveClient({ attemptId, title, template, kind, questions, startedAt, timeLimitMin }: SolveProps) {
  // اللصق مقفول في الامتحانات بس. الواجب عادي، الطالب يلصق أو يرفع صور.
  // الوقت واللصق بيتحسبوا في الامتحان بس: الواجب مفتوح للطالب مهما حصل.
  const timed = kind === "exam" && !!timeLimitMin;
  const pasteBlocked = timed;
  const router = useRouter();
  // آخر سؤال وقف عنده: بنحفظه في المتصفح عشان لو قفل ورجع يكمّل من نفس السؤال.
  // صور إجابة متعددة لكل سؤال، بترتيب الرفع. مفيش حد لعدد الصور.
  const [answerImages, setAnswerImages] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    questions.forEach((q) => {
      const list = q.answerImages?.length ? q.answerImages : (q.answerAssetId ? [q.answerAssetId] : []);
      if (list.length) init[q.id] = list;
    });
    return init;
  });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; pct: number } | null>(null);
  const [index, setIndex] = useState(() => {
    if (typeof window === "undefined") return 0;
    const saved = Number(window.localStorage.getItem(`solve:${attemptId}`) ?? 0);
    return Number.isFinite(saved) && saved >= 0 && saved < questions.length ? saved : 0;
  });
  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem(`solve:${attemptId}`, String(index));
  }, [attemptId, index]);
  const [answers, setAnswers] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    questions.forEach((q) => { init[q.id] = q.selected ?? []; });
    return init;
  });
  const [written, setWritten] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    questions.forEach((q) => { if (q.answerText) init[q.id] = q.answerText; });
    return init;
  });
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  // نص اتكتب ولسه السيرفر ما أكّدش حفظه (النت قطع مثلًا). بنحاول تاني أول ما يرجع وقبل التسليم.
  const [unsaved, setUnsaved] = useState<Record<string, boolean>>({});
  const unsavedRef = useRef<Record<string, string>>({});
  // وقت آخر حرف كتبه الطالب في كل سؤال، بيتبعت مع الإجابة عشان السيرفر يفرّق بين
  // طالب خلّص في الوقت والنت قطعه، وطالب كتب بعد ما الوقت خلص.
  const typedAtRef = useRef<Record<string, string>>({});
  // بعد ما الوقت يخلص بنقفل الكتابة، وبنحفظ اللي اتكتب قبل كده وبعدين بنسلّم.
  const [locked, setLocked] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [full, setFull] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const submittedRef = useRef(false);

  const q = questions[index];
  // السؤال بيتحسب متجاوب لو الطالب اختار إجابة أو رفع صورة إجابة (أو أكتر).
  const isAnswered = useCallback((qid: string) => (answers[qid]?.length ?? 0) > 0 || (answerImages[qid]?.length ?? 0) > 0 || !!(written[qid] ?? "").trim(), [answers, answerImages, written]);
  const answeredCount = useMemo(() => questions.filter((q) => isAnswered(q.id)).length, [questions, isAnswered]);

  useEffect(() => {
    if (!timed) return;
    const deadline = new Date(startedAt).getTime() + timeLimitMin * 60000;
    const tick = () => {
      const rest = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setLeft(rest);
      if (rest === 0 && !submittedRef.current) {
        setLocked(true);
        void (async () => { await flushUnsaved(); void submit(true); })();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timed, startedAt]);

  const save = useCallback(async (questionId: string, selected: string[]) => {
    setSaving("saving");
    try {
      const res = await fetch(`/api/attempts/${attemptId}/answer`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, selected }),
      });
      if (!res.ok) throw new Error("save failed");
      setSaving("saved");
    } catch {
      setSaving("idle");
      setError("تعذر حفظ الإجابة. تأكد من الاتصال وسنعيد المحاولة عند التغيير التالي.");
    }
  }, [attemptId]);

  const saveWritten = useCallback(async (questionId: string, text: string) => {
    setSaving("saving");
    try {
      const res = await fetch(`/api/attempts/${attemptId}/answer`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, text, typedAt: typedAtRef.current[questionId] ?? null }),
      });
      if (!res.ok) throw new Error("save failed");
      delete unsavedRef.current[questionId];
      setUnsaved((m) => { const next = { ...m }; delete next[questionId]; return next; });
      setSaving("saved");
      setError("");
    } catch {
      unsavedRef.current[questionId] = text;
      setUnsaved((m) => ({ ...m, [questionId]: true }));
      setSaving("idle");
      setError("الإجابة مش متحفظة. مفيش اتصال بالنت، وهنحفظها أول ما يرجع وقبل التسليم.");
    }
  }, [attemptId]);

  /** بنحفظ كل اللي لسه مش متحفظ (أول ما النت يرجع أو قبل التسليم). */
  const flushUnsaved = useCallback(async () => {
    for (const [qid, text] of Object.entries(unsavedRef.current)) {
      try {
        const res = await fetch(`/api/attempts/${attemptId}/answer`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId: qid, text, typedAt: typedAtRef.current[qid] ?? null }),
        });
        if (!res.ok) continue;
        delete unsavedRef.current[qid];
        setUnsaved((m) => { const next = { ...m }; delete next[qid]; return next; });
      } catch { /* لسه مفيش نت: بنسيبها متأجلة */ }
    }
  }, [attemptId]);

  // أول ما الاتصال يرجع، بنحفظ اللي متأجل من غير ما الطالب يعمل حاجة.
  useEffect(() => {
    const onOnline = () => { void flushUnsaved(); };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushUnsaved]);

  const pick = (key: string) => {
    if (!q) return;
    const multi = q.type === "multi";
    const current = answers[q.id] ?? [];
    const next = multi
      ? current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
      : [key];
    setAnswers((prev) => ({ ...prev, [q.id]: next }));
    void save(q.id, next);
  };

  async function submit(auto = false) {
    if (submittedRef.current) return;
    if (!auto) {
      const unanswered = questions.length - answeredCount;
      if (!confirmOpen) { setConfirmOpen(true); return; }
      // مفيش نافذة من المتصفح: لو فيه أسئلة بدون إجابة، بنكمّل التسليم وبنقول للطالب
      // في نفس الشاشة إن فيه أسئلة فاضية، التأكيد الحقيقي هو زرار «تأكيد التسليم».
      if (unanswered > 0) setNotice(`فيه ${countN(unanswered, "question")} بدون إجابة، هيتسلم زي ما هو.`);
    }
    submittedRef.current = true;
    setSubmitting(true);
    setError("");
    // أي إجابة لسه متحفظتش بتتحفظ قبل التسليم، عشان ما يتسلمش سؤال فاضي بالغلط.
    await flushUnsaved();
    try {
      // لو السيرفر اتأخر في الرد، مش بنسيب الطالب على «جارٍ التسليم…» للأبد:
      // بنسأل تاني بعد شوية، وبعد كده بنوديه صفحة نتائجه، التسليم بيكون وصل أو لأ، والصفحة تقول.
      const ctl = new AbortController();
      const guard = window.setTimeout(() => ctl.abort(), 20000);
      const res = await fetch(`/api/attempts/${attemptId}/submit`, { method: "POST", signal: ctl.signal }).finally(() => window.clearTimeout(guard));
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "تعذر التسليم");
      router.push(`/app/student/results/${attemptId}`);
    } catch (e: any) {
      submittedRef.current = false;
      if (e?.name === "AbortError") {
        setError("التسليم اتأخر في الرد. بنفتح نتائجك للتأكد.");
        router.push("/app/student/results");
        return;
      }
      setSubmitting(false);
      const msg = String(e?.message ?? "");
      setError(/fetch|network|load failed|aborted/i.test(msg)
        ? "مفيش اتصال بالنت، فالتسليم لسه ما وصلش. بنحاول تاني لوحدنا أول ما الاتصال يرجع."
        : (msg || "تعذر التسليم. جرّب مرة أخرى."));
    }
  }

  const go = (i: number) => { setIndex(Math.max(0, Math.min(questions.length - 1, i))); setZoom(1); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(index + 1);
      if (e.key === "ArrowRight") go(index - 1);
      if (["1", "2", "3", "4"].includes(e.key)) pick(LETTERS[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, answers]);

  const timeText = !timed || left === null ? null : `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  const imageBlock = (fullscreen: boolean) => (
    <div
      className={fullscreen ? "fullscreen-img" : `q-image-wrap${q?.pages?.length ? "" : " text-only"}`}
      onTouchStart={(e) => {
        if (e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinch.current = { dist: Math.hypot(dx, dy), zoom };
        }
      }}
      onTouchMove={(e) => {
        if (e.touches.length === 2 && pinch.current) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const ratio = Math.hypot(dx, dy) / pinch.current.dist;
          setZoom(Math.min(4, Math.max(1, pinch.current.zoom * ratio)));
        }
      }}
      onTouchEnd={() => { pinch.current = null; setZoom((z) => Math.min(4, Math.max(1, Math.round(z * 4) / 4))); }}
    >
      {q?.pages?.length ? q.pages.map((p, i) => (
        <img key={i} src={`/api/files/${p.assetId}`} alt={`صفحة السؤال ${q.position}`} className="q-image" style={{ transform: `scale(${zoom})` }} />
      )) : (
        <div className="stem-text"><Stem text={q?.stem} /></div>
      )}
    </div>
  );

  const letterOnly = (q?.options ?? []).every((o) => /^[أ-يA-Fa-f]$/.test(String(o).trim()));

  return (
    <div className={`stack gap-12 tpl-${template}`} style={{ paddingBottom: 8 }}>
      <div className="card card-pad" style={{ padding: "12px 16px" }}>
        <div className="row between gap-8 wrap">
          <div>
            <div className="strong">{title}</div>
            <div className="xs muted">السؤال {index + 1} من {questions.length} · جاوبت {answeredCount}</div>
          </div>
          <div className="row gap-8">
            {timeText ? <span className={`badge ${left !== null && left < 120 ? "badge-danger" : "badge-warn"}`}><Timer size={12} /> {timeText}</span> : null}
            <span className="xs muted">{saving === "saving" ? "جارٍ الحفظ…" : saving === "saved" ? "محفوظ ✓" : ""}</span>
          </div>
        </div>
        <div className="q-strip" style={{ marginTop: 10 }}>
          {questions.map((qq, i) => (
            <button key={qq.id} type="button"
              className={`q-chip ${i === index ? "current" : ""} ${isAnswered(qq.id) ? "answered" : ""}`}
              onClick={() => go(i)} aria-label={`سؤال ${i + 1}`}>
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <div className="q-frame">
        <div className="row between gap-8" style={{ padding: "8px 12px", borderBottom: "1px solid var(--line)" }}>
          <span className="row gap-6 xs muted"><span className="badge">سؤال {q?.shownNo ?? index + 1}</span> {q?.points} درجة</span>
          <span className="row gap-6">
            <button type="button" onClick={() => setZoom(1)} aria-label="ملء العرض" aria-pressed={zoom === 1} className={`btn btn-sm ${zoom === 1 ? "btn-primary" : "btn-ghost"}`}>ملء العرض</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(1, z - 0.25))} aria-label="تصغير"><Minus size={16} /></button>
            <span className="xs mono"><Pct value={zoom * 100} /></span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(4, z + 0.25))} aria-label="تكبير"><Plus size={16} /></button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFull(true)} aria-label="ملء الشاشة"><Maximize2 size={16} /></button>
          </span>
        </div>
        {imageBlock(false)}
        <div className="card-body stack gap-8">
          {q?.manual ? (
            <div className="stack gap-8">
              <p className="essay-note">سؤال مقالي: اكتب إجابتك في الخانة اللي تحت. مش مطلوب منك تختار حاجة.</p>
              <label className="field">
                <span className="label">إجابة مكتوبة</span>
                <textarea
                  className="textarea"
                  rows={5}
                  value={written[q.id] ?? ""}
                  placeholder="اكتب إجابتك هنا"
                  {...(pasteBlocked
                    ? {
                        onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => { e.preventDefault(); setNotice("اللصق مقفول في الامتحان، اكتب إجابتك بنفسك."); },
                        onDrop: (e: React.DragEvent<HTMLTextAreaElement>) => { e.preventDefault(); setNotice("اللصق مقفول في الامتحان، اكتب إجابتك بنفسك."); },
                      }
                    : {})}
                  readOnly={locked}
                  onChange={(e) => {
                    const v = e.target.value;
                    setWritten((m) => ({ ...m, [q.id]: v }));
                    unsavedRef.current[q.id] = v;
                    typedAtRef.current[q.id] = new Date().toISOString();
                    setUnsaved((m) => ({ ...m, [q.id]: true }));
                  }}
                  onBlur={(e) => { const v = e.target.value; if (v !== (q.answerText ?? "")) void saveWritten(q.id, v); }}
                />
                {unsaved[q.id] ? (
                  <span className="xs" style={{ color: "var(--warn, #B4690E)" }}>الإجابة مش متحفظة · هنحفظها أول ما النت يرجع</span>
                ) : null}
                {locked ? <span className="xs" style={{ color: "var(--danger, #C0392B)" }}>الوقت خلص. بنحفظ إجابتك وبنسلّم.</span> : null}
                <span className="xs muted">{pasteBlocked ? "اللصق مقفول في الامتحان، اكتب إجابتك بنفسك. الإجابة بتتحفظ لوحدها." : "الإجابة بتتحفظ لوحدها. تقدر تلصق نص في الخانة، أو ترفع صور إجابتك تحت."}</span>
              </label>
              <p className="small muted">أو ارفع صور إجابتك على السؤال ده، تقدر ترفع كذا صورة، وبأي حجم مسموح لمساحتك.</p>
              {(answerImages[q.id] ?? []).length ? (
                <div className="answer-thumbs">
                  {(answerImages[q.id] ?? []).map((assetId, i) => (
                    <div key={assetId} className="answer-thumb">
                      <a href={`/api/files/${assetId}`} target="_blank" rel="noopener" title={`صورة ${ar(i + 1)}`}>
                        <img src={`/api/files/${assetId}`} alt={`صورة ${ar(i + 1)} من الإجابة`} />
                      </a>
                      <div className="answer-thumb-bar">
                        <span className="xs muted">{ar(i + 1)}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={async () => {
                            const res = await fetch(`/api/attempts/${attemptId}/answer-image?questionId=${encodeURIComponent(q.id)}&assetId=${encodeURIComponent(assetId)}`, { method: "DELETE" });
                            const data = await res.json().catch(() => ({}));
                            if (!res.ok) { setError(data.error ?? "مش قادر أحذف الصورة"); return; }
                            setAnswerImages((m) => ({ ...m, [q.id]: (m[q.id] ?? []).filter((a) => a !== assetId) }));
                            setNotice("اتحذفت الصورة");
                          }}
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              <label className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }}>
                {uploading
                  ? progress ? `جارٍ الرفع… ${ar(progress.done)} من ${ar(progress.total)}` : "جارٍ الرفع…"
                  : (answerImages[q.id] ?? []).length ? "أضف صورة تانية" : "ارفع صور الإجابة"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files ?? []);
                    if (!files.length || !q) return;
                    setUploading(true); setError("");
                    // الرفع واحد ورا التاني عشان الترتيب يبقى زي ما الطالب اختارهم.
                    let done = 0;
                    setProgress({ done, total: files.length, pct: 0 });
                    for (const f of files) {
                      const okUpload = await new Promise<{ ok: boolean; assetId?: string; error?: string }>((resolve) => {
                        const fd = new FormData();
                        fd.append("image", f);
                        fd.append("questionId", q.id);
                        const xhr = new XMLHttpRequest();
                        xhr.open("POST", `/api/attempts/${attemptId}/answer-image`);
                        xhr.upload.onprogress = (ev) => {
                          if (!ev.lengthComputable) return;
                          setProgress({ done, total: files.length, pct: Math.round(((done + ev.loaded / ev.total) / files.length) * 100) });
                        };
                        xhr.onload = () => {
                          let data: any = {};
                          try { data = JSON.parse(xhr.responseText || "{}"); } catch { data = {}; }
                          resolve(xhr.status >= 200 && xhr.status < 300 ? { ok: true, assetId: data.assetId } : { ok: false, error: data.error });
                        };
                        xhr.onerror = () => resolve({ ok: false, error: "الاتصال قطع وسط الرفع" });
                        xhr.send(fd);
                      });
                      if (!okUpload.ok) { setError(okUpload.error ?? "تعذر رفع الصورة"); break; }
                      done += 1;
                      setAnswerImages((m) => ({ ...m, [q.id]: [...(m[q.id] ?? []), okUpload.assetId!] }));
                      setProgress({ done, total: files.length, pct: Math.round((done / files.length) * 100) });
                    }
                    setUploading(false);
                    setProgress(null);
                    setNotice("اتحفظت صور الإجابة ✓");
                    e.target.value = "";
                  }}
                />
              </label>
              {progress ? (
                <div className="meter" style={{ maxWidth: 260 }}><span style={{ width: `${progress.pct}%` }} /></div>
              ) : null}
            </div>
          ) : (
          <>
          <p className="small muted">{letterOnly ? "اختر الحرف الصحيح" : "اختر الإجابة الصحيحة"}{q?.type === "multi" ? " (يمكن اختيار أكثر من إجابة)" : ""}:</p>
          <div className="stack gap-8 options-list">
            {(q?.options ?? []).map((opt, i) => {
              const key = LETTERS[i];
              const selected = (answers[q?.id ?? ""] ?? []).includes(key);
              return (
                <button key={key} type="button" className={`option-btn ${selected ? "selected" : ""}`} onClick={() => pick(key)}>
                  <span className="option-key">{letterOnly ? opt : keyAr(key)}</span>
                  {letterOnly ? null : <span className="option-text">{opt}</span>}
                  {selected ? <Check size={18} style={{ marginInlineStart: "auto" }} /> : null}
                </button>
              );
            })}
          </div>
          </>
          )}
        </div>
      </div>

      <div className="solve-bar">
        <div className="container row between gap-8">
          <button type="button" className="btn btn-outline" onClick={() => go(index - 1)} disabled={index === 0}>
            <ChevronRight size={16} /> السابق
          </button>
          <span className="xs muted">جاوبت {answeredCount} من {questions.length}</span>
          {index < questions.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => go(index + 1)}>
              التالي <ChevronLeft size={16} />
            </button>
          ) : (
            <button type="button" className="btn btn-accent" onClick={() => submit(false)} disabled={submitting}>
              {submitting ? "جارٍ التسليم…" : "تسليم"}
            </button>
          )}
        </div>
      </div>

      {confirmOpen && !submitting ? (
        <div className="card card-pad" style={{ borderColor: "var(--accent)" }}>
          <div className="row between gap-8">
            <span className="strong">تأكيد التسليم</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmOpen(false)}><X size={16} /></button>
          </div>
          <p className="small muted" style={{ marginTop: 6 }}>
            جاوبت {answeredCount} من {questions.length}. فيه {questions.length - answeredCount} سؤال بدون إجابة.
            بعد التسليم تُثبَّت المحاولة ولا يمكن تعديلها.
          </p>
          <div className="row gap-8" style={{ marginTop: 10 }}>
            <button className="btn btn-primary" onClick={() => submit(false)}>تأكيد التسليم</button>
            <button className="btn btn-outline" onClick={() => setConfirmOpen(false)}>رجوع للحل</button>
          </div>
        </div>
      ) : null}

      {full && typeof document !== "undefined" ? createPortal(
        <div className="fullscreen-img" onClick={() => setFull(false)}>
          <div className="row gap-8" style={{ position: "fixed", top: 12, insetInlineEnd: 12, zIndex: 90 }}>
            <button className="btn btn-outline btn-sm" onClick={(e) => { e.stopPropagation(); setZoom((z) => Math.min(4, z + 0.25)); }}><Plus size={16} /></button>
            <button className="btn btn-outline btn-sm" onClick={(e) => { e.stopPropagation(); setZoom((z) => Math.max(1, z - 0.25)); }}><Minus size={16} /></button>
            <button className="btn btn-outline btn-sm" onClick={() => setFull(false)}><X size={16} /></button>
          </div>
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 900, width: "100%" }}>{imageBlock(true)}</div>
        </div>,
        document.body
      ) : null}
    </div>
  );
}
