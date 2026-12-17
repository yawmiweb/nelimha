"use client";
import { pct } from "@/lib/format";
import { StyledSelect } from "@/components/StyledSelect";
import { useMemo, useRef, useState } from "react";
import { MessageCircle, AlertTriangle, Check, Link2, Send, Filter, Save, Laptop } from "lucide-react";
import { WA_VARIABLES } from "@/lib/whatsapp";
import type { StudentRow } from "@/lib/wa-campaign";
import { loadListAction, markSentAction, savePresetAction, ensureCampaignAction } from "@/app/app/whatsapp/campaign-actions";

type Course = { id: string; title: string };
type Lecture = { id: string; title: string; date: string | null; course_id: string };
type Preset = { id: string; name: string; filters: any };

function waLink(phone: string, text: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

const DEFAULT_BODY = `أهلاً {{student_name}} 👋
فاكرينك بمحاضرة {{lecture_name}} بتاريخ {{lecture_date}}.
آخر امتحان: {{last_exam}}
لو محتاج أي حاجة كلمني. — {{teacher_name}}`;

export function WaCampaign({ kind, courses, lectures, presets: initialPresets }: {
  kind: string; courses: Course[]; lectures: Lecture[]; presets: Preset[];
}) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [recipient, setRecipient] = useState<"student" | "guardian">("student");
  const [mode, setMode] = useState<"behind" | "latest" | "broadcast">("behind");
  const [lectureId, setLectureId] = useState<string>("");
  const [body, setBody] = useState(DEFAULT_BODY);
  const [status, setStatus] = useState<"all" | "behind" | "ontrack">("all");
  const [filterLecture, setFilterLecture] = useState<string>("");
  const [minGrade, setMinGrade] = useState<string>("");
  const [maxGrade, setMaxGrade] = useState<string>("");
  const [isNew, setIsNew] = useState(false);
  const [isTop, setIsTop] = useState(false);
  const [periodDays, setPeriodDays] = useState<string>("all");
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [presets, setPresets] = useState<Preset[]>(initialPresets);
  const [presetName, setPresetName] = useState("");
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const courseLectures = useMemo(() => lectures.filter((l) => !courseId || l.course_id === courseId), [lectures, courseId]);
  const sentCount = rows.filter((r) => r.state !== "none").length;
  const total = rows.length;
  const nextIdx = rows.findIndex((r) => r.state === "none" && r.phone_ok);
  const preview = rows.find((r) => r.phone_ok) ?? rows[0];

  function filters() {
    return {
      course_id: courseId, status,
      lecture_id: filterLecture || null,
      min_grade: minGrade ? Number(minGrade) : null,
      max_grade: maxGrade ? Number(maxGrade) : null,
      is_new: isNew, is_top: isTop,
      period_days: periodDays === "all" ? null : Number(periodDays),
    };
  }

  async function refresh() {
    if (!courseId) { setMsg("اختار الكورس الأول."); return; }
    setLoading(true); setMsg(null);
    try {
      const saved = await ensureCampaignAction({
        campaign_id: campaignId, course_id: courseId, recipient, mode,
        lecture_id: mode === "broadcast" ? lectureId || null : null,
        message_body: body, filters: filters(), title: courses.find((c) => c.id === courseId)?.title ?? "",
      });
      const cid = saved.campaignId ?? campaignId;
      if (saved.campaignId) setCampaignId(saved.campaignId);
      const res = await loadListAction({
        campaign_id: cid, course_id: courseId, recipient, mode,
        lecture_id: mode === "broadcast" ? lectureId || null : null,
        message_body: body, filters: filters(),
      });
      setRows(res.rows as StudentRow[]);
      if (res.error) setMsg(res.error);
      else if (!res.rows.length) setMsg("مفيش طلاب مطابقين للفلتر ده.");
    } catch (e: any) {
      setMsg("حصلت مشكلة في تحميل القائمة. جرّب تحدّث تاني.");
    }
    setLoading(false);
  }

  function insertVar(key: string) {
    const el = bodyRef.current;
    const token = `{{${key}}}`;
    if (!el) { setBody((b) => b + token); return; }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + token.length, start + token.length); });
  }

  async function send(row: StudentRow) {
    if (!row.phone_ok || !row.target_phone) return;
    window.open(waLink(row.target_phone, row.body), "_blank", "noopener,noreferrer");
    setRows((rs) => rs.map((r) => (r.student_id === row.student_id ? { ...r, state: "sent", sent_at: new Date().toISOString() } : r)));
    await markSentAction({ campaignId: campaignId ?? "", studentId: row.student_id, targetKind: row.target_kind, phone: row.target_phone, body: row.body });
  }

  function jumpNext() {
    if (nextIdx < 0) return;
    const el = document.getElementById(`wa-row-${rows[nextIdx].student_id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function savePresetNow() {
    if (!presetName.trim()) { setMsg("اكتب اسم للفلتر الأول."); return; }
    const res = await savePresetAction(presetName, filters());
    setPresets(res.presets as Preset[]);
    setPresetName("");
    setMsg("الفلتر اتحفظ.");
  }

  function applyPreset(p: Preset) {
    const f = p.filters ?? {};
    if (f.course_id) setCourseId(f.course_id);
    setStatus(f.status ?? "all");
    setFilterLecture(f.lecture_id ?? "");
    setMinGrade(f.min_grade != null ? String(f.min_grade) : "");
    setMaxGrade(f.max_grade != null ? String(f.max_grade) : "");
    setIsNew(!!f.is_new); setIsTop(!!f.is_top);
    setPeriodDays(f.period_days ? String(f.period_days) : "all");
  }

  return (
    <div className="wa-campaign">
      <div className="card wac-note">
        <Laptop size={16} />
        <span>الشاشة دي أسهل بكتير من اللابتوب — القائمة طويلة والإرسال واحد ورا التاني.</span>
      </div>

      <section className="card wac-block">
        <h2 className="wac-h">1. مين هيوصله؟</h2>
        <div className="wac-grid">
          <label className="field">
            <span>الكورس</span>
            <StyledSelect value={courseId} onChange={(e) => { setCourseId(e.target.value); setLectureId(""); setFilterLecture(""); }}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </StyledSelect>
          </label>
          <label className="field">
            <span>المستلم</span>
            <StyledSelect value={recipient} onChange={(e) => setRecipient(e.target.value as any)}>
              <option value="student">الطالب</option>
              <option value="guardian">ولي الأمر</option>
            </StyledSelect>
          </label>
          <label className="field">
            <span>المحاضرة في الرسالة</span>
            <StyledSelect value={mode} onChange={(e) => setMode(e.target.value as any)}>
              <option value="behind">المحاضرة اللي كل طالب متأخر منها</option>
              <option value="latest">آخر محاضرة نزلت</option>
              <option value="broadcast">محاضرة واحدة للكل</option>
            </StyledSelect>
          </label>
          {mode === "broadcast" && (
            <label className="field">
              <span>اختار المحاضرة</span>
              <StyledSelect value={lectureId} onChange={(e) => setLectureId(e.target.value)}>
                <option value="">— اختار —</option>
                {courseLectures.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
              </StyledSelect>
            </label>
          )}
        </div>
        {mode === "broadcast" && !lectureId && <p className="small muted">اختار المحاضرة عشان الرسالة تتحسب صح.</p>}
      </section>

      <section className="card wac-block">
        <h2 className="wac-h">2. الرسالة</h2>
        <textarea ref={bodyRef} className="wac-body" value={body} rows={6} onChange={(e) => setBody(e.target.value)} />
        <div className="wac-vars">
          {WA_VARIABLES.map((v) => (
            <button type="button" key={v.key} className="chip" onClick={() => insertVar(v.key)} title={v.sample}>
              {v.label}
            </button>
          ))}
        </div>
        {recipient === "guardian" && (
          <p className="small muted">
            لينك تقرير الطالب بيتحط في الرسالة نفسها. واتساب بيبعت نص بس، فلو عايز تبعت ملف PDF نفسه ابعته بإيدك من واتساب.
          </p>
        )}
        {preview && (
          <div className="wac-preview">
            <span className="small muted">معاينة لـ {preview.name}</span>
            <div className="wac-bubble">{preview.body}</div>
          </div>
        )}
      </section>

      <section className="card wac-block">
        <h2 className="wac-h"><Filter size={16} /> 3. الفلتر</h2>
        <div className="wac-grid">
          <label className="field">
            <span>حالة الطالب</span>
            <StyledSelect value={status} onChange={(e) => setStatus(e.target.value as any)}>
              <option value="all">الكل</option>
              <option value="behind">متأخرين بس</option>
              <option value="ontrack">ماشيين في وقتهم</option>
            </StyledSelect>
          </label>
          <label className="field">
            <span>متأخر من محاضرة</span>
            <StyledSelect value={filterLecture} onChange={(e) => setFilterLecture(e.target.value)}>
              <option value="">أي محاضرة</option>
              {courseLectures.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </StyledSelect>
          </label>
          <label className="field">
            <span>آخر امتحان أقل من (نسبة)</span>
            <input type="number" min={0} max={100} value={minGrade} onChange={(e) => setMinGrade(e.target.value)} placeholder="0" />
          </label>
          <label className="field">
            <span>فترة التقرير</span>
            <StyledSelect value={periodDays} onChange={(e) => setPeriodDays(e.target.value)}>
              <option value="all">من بداية الكورس</option>
              <option value="7">آخر أسبوع</option>
              <option value="30">آخر 30 يوم</option>
              <option value="60">آخر 60 يوم</option>
            </StyledSelect>
          </label>
          <label className="field">
            <span>لـ (نسبة)</span>
            <input type="number" min={0} max={100} value={maxGrade} onChange={(e) => setMaxGrade(e.target.value)} placeholder="100" />
          </label>
        </div>
        <div className="wac-checks">
          <label className="check"><input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} /> طلاب جدد</label>
          <label className="check"><input type="checkbox" checked={isTop} onChange={(e) => setIsTop(e.target.checked)} /> أعلى الطلاب</label>
        </div>
        <div className="wac-save">
          <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="اسم الفلتر (مثال: متأخرين رياضيات 3)" />
          <button type="button" className="btn ghost" onClick={savePresetNow}><Save size={15} /> احفظ الفلتر</button>
        </div>
        {!!presets.length && (
          <div className="wac-vars">
            {presets.map((p) => <button type="button" key={p.id} className="chip" onClick={() => applyPreset(p)}>{p.name}</button>)}
          </div>
        )}
        <div className="wac-actions">
          <button type="button" className="btn primary" onClick={refresh} disabled={loading}>{loading ? "بيحمّل…" : "حدّث القائمة"}</button>
          {total > 0 && <span className="small muted">تم إرسال {sentCount} من {total}</span>}
          {nextIdx >= 0 && <button type="button" className="btn ghost" onClick={jumpNext}>التالي مش مُرسل</button>}
        </div>
        {msg && <p className="small">{msg}</p>}
      </section>

      <section className="card wac-block" ref={listRef}>
        <h2 className="wac-h">4. القائمة</h2>
        {!rows.length && <p className="small muted">اختار الكورس واضغط «حدّث القائمة».</p>}
        <div className="wac-list">
          {rows.map((r, i) => (
            <div id={`wa-row-${r.student_id}`} key={r.student_id}
              className={`wac-row${r.state !== "none" ? " done" : ""}${i === nextIdx ? " next" : ""}`}>
              <div className="wac-who">
                <strong>{r.name}</strong>
                <span className="small muted">
                  {r.phone_ok ? r.target_phone : "رقم ناقص أو غلط"}
                  {r.behind_count > 0 ? ` · متأخر ${r.behind_count}` : " · ماشي في وقته"}
                  {r.avg_percent !== null ? ` · ${pct(r.avg_percent)}` : ""}
                </span>
                <span className="small muted">{r.resolved_lecture_name ? `محاضرة: ${r.resolved_lecture_name}` : ""}</span>
              </div>
              <div className="wac-state">
                {r.state === "sent" ? <span className="pill ok"><Check size={13} /> تم الإرسال</span>
                  : r.state === "replied" ? <span className="pill ok">رد</span>
                  : <span className="pill">لسه</span>}
              </div>
              <div className="wac-rowbtns">
                {r.report_token && (
                  <a className="btn ghost small" href={`/r/${r.report_token}`} target="_blank" rel="noopener noreferrer"><Link2 size={14} /> التقرير</a>
                )}
                {r.phone_ok
                  ? <button type="button" className="btn primary" onClick={() => send(r)}><MessageCircle size={15} /> واتساب</button>
                  : <span className="pill warn"><AlertTriangle size={13} /> رقم ناقص</span>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
