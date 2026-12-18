"use client";
import { ar, countN, countPhrase, fmtDateTime } from "@/lib/format";
import { StyledSelect } from "@/components/StyledSelect";
import { useMemo, useState } from "react";
import { WA_VARIABLES, WA_TRIGGERS, WA_RECIPIENTS, renderMessage, passcodeRisk } from "@/lib/whatsapp";
import { SubmitButton } from "@/components/SubmitButton";
import {
  saveConnectionAction, setConnectionStatusAction, saveTemplateAction, toggleTemplateAction,
  deleteTemplateAction, saveAutomationAction, toggleAutomationAction, deleteAutomationAction,
  killSwitchAction, markSentAction, queueSentAction, queueInAppAction,
} from "@/app/app/whatsapp/actions";


export interface StudioTemplate { id: string; title: string; body: string; audience: string; is_on: number }
export interface StudioAutomation { id: string; trigger_key: string; timing: string | null; recipient: string; message_id: string | null; course_id: string | null; is_on: number }
export interface StudioLog { id: string; body: string; status: string; sent_at: string; student_name?: string }
export interface StudioStudent { id: string; full_name: string; phone: string }
export interface StudioQueueItem {
  key: string; templateId: string; templateTitle: string; triggerKey: string; timing: string | null;
  studentId: string; studentName: string; phone: string; body: string;
  channel: "whatsapp" | "inapp"; reason: string; paced: boolean;
}

const SAMPLE: Record<string, string> = Object.fromEntries(WA_VARIABLES.map((v) => [v.key, v.sample]));
const TRIGGER_LABEL: Record<string, string> = Object.fromEntries(WA_TRIGGERS.map((t) => [t.key, t.label]));
const RECIPIENT_LABEL: Record<string, string> = Object.fromEntries(WA_RECIPIENTS.map((r) => [r.key, r.label]));

function arabicTime(iso: string) {
  // بيمر من نفس هيلبر التواريخ بتاع المنصة، مش Intl على المزاج.
  return fmtDateTime(iso);
}

export function WhatsAppStudio({
  kind, ownerName, connection, templates, automations, log, kill, students, courses, queue, queueInfo,
}: {
  kind: "teacher" | "academy" | "admin";
  ownerName: string;
  connection?: { phone: string | null; status: string } | null;
  templates: StudioTemplate[];
  automations: StudioAutomation[];
  log: StudioLog[];
  kill: boolean;
  students: StudioStudent[];
  courses: { id: string; title: string }[];
  queue: StudioQueueItem[];
  queueInfo: { total: number; whatsapp: number; inapp: number; quiet: boolean; killed: boolean };
}) {
  const [body, setBody] = useState("أهلًا {{student_name}}\nفاضل لك {{behind_lectures}} في {{course_name}}. تحب نرتبها مع بعض؟\n— {{teacher_name}}");
  const [title, setTitle] = useState("تنبيه متابعة");
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const preview = useMemo(() => renderMessage(body, SAMPLE), [body]);
  const chosen = students.find((s) => s.id === studentId);
  const realText = useMemo(() => {
    const vals = { ...SAMPLE, student_name: chosen?.full_name?.split(" ")[0] ?? SAMPLE.student_name, teacher_name: ownerName };
    return renderMessage(body, vals);
  }, [body, chosen, ownerName]);
  const waHref = chosen ? `https://wa.me/${(chosen.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(realText)}` : "#";
  const connected = connection?.status === "connected";
  const risky = passcodeRisk(body);

  return (
    <div className="wa-studio">
      {kill ? (
        <div className="wa-kill-note">
          رسائل واتساب موقوفة من إدارة المنصة. الإعدادات بتتحفظ، لكن مفيش رسالة بتخرج لحد ما الإيقاف يتشال.
        </div>
      ) : null}

      <section data-sec="number" className="card wa-connect">
        <div className="card-head">
          <h2>الربط</h2>
          <span className={`wa-pill ${connected ? "is-on" : ""}`}>{connected ? "متصل" : connection?.phone ? "رقم محفوظ، مش متأكد" : "مش متصل"}</span>
        </div>
        <div className="card-body">
          <p className="small muted">
            الرسائل بتخرج من واتساب بتاعك انت. المنصة بتجهّز الرسالة وبتفتحها لك في واتساب بضغطة،
            وبتسجل إنها خرجت. الإرسال التلقائي من غير ضغطة محتاج توثيق واتساب بزنس، ولما يبقى جاهز
            هنوصّله هنا على نفس الشاشة.
          </p>
          <form action={saveConnectionAction} className="wa-inline">
            <label className="field">
              <span className="label">رقم الواتساب</span>
              <input className="input" name="phone" defaultValue={connection?.phone ?? ""} placeholder="رقم الواتساب بتاعك" inputMode="tel" />
            </label>
            <SubmitButton className="btn btn-primary btn-sm">حفظ الرقم</SubmitButton>
          </form>
          {connection?.phone ? (
            <div className="wa-inline">
              <form action={setConnectionStatusAction}>
                <input type="hidden" name="status" value={connected ? "pending" : "connected"} />
                <SubmitButton className="btn btn-soft btn-sm">{connected ? "أوقف الربط" : "أكّد إن الرقم شغّال"}</SubmitButton>
              </form>
              <a className="btn btn-outline btn-sm" href={`https://wa.me/${(connection.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent("تجربة من نِلِمّها: الرقم ده مربوط بنجاح")}`} target="_blank" rel="noreferrer">جرّب على رقمك</a>
            </div>
          ) : null}
        </div>
      </section>

      <section data-sec="queue" className="card">
        <div className="card-head">
          <h2>قائمة الإرسال</h2>
          <span className="xs muted">
            {countPhrase(queueInfo.total, "message")} جاهزة · {ar(queueInfo.whatsapp)} على واتساب · {countN(queueInfo.inapp, "notice")} جوه التطبيق
          </span>
        </div>
        <div className="card-body">
          <p className="small muted">
            دي الرسائل اللي مستحقة النهاردة من أتمتتك. اللي عنده واتساب بياخدها بضغطة منك، واللي مش موافق
            على واتساب أو الرسائل موقوفة بياخدها إشعار جوه التطبيق بدل ما تضيع.
            {queueInfo.quiet ? " دلوقتي وقت هادي (9 مساءً لـ 8 صباحًا)، فالرسائل بتتجهز وتستنى الصبح." : ""}
          </p>
          <div className="wa-list">
            {queue.length === 0 ? <p className="small muted">مفيش رسائل مستحقة دلوقتي.</p> : null}
            {queue.map((q) => (
              <div key={q.key} className={`wa-row ${q.paced ? "is-paused" : ""}`}>
                <span className="wa-row-text">
                  <span className="strong small">{q.studentName} · {q.templateTitle}</span>
                  <span className="xs muted">{q.body.slice(0, 90)}</span>
                  <span className="xs muted">
                    {q.channel === "whatsapp" ? "واتساب" : `إشعار جوه التطبيق${q.reason ? ` — ${q.reason}` : ""}`}
                    {q.paced ? " · مستنية الصبح" : ""}
                  </span>
                </span>
                {q.channel === "whatsapp" ? (
                  <>
                    <a className="btn btn-sm btn-outline" href={`https://wa.me/${q.phone.replace(/\D/g, "")}?text=${encodeURIComponent(q.body)}`} target="_blank" rel="noreferrer">افتح واتساب</a>
                    <form action={queueSentAction}>
                      <input type="hidden" name="student_id" value={q.studentId} />
                      <input type="hidden" name="template_id" value={q.templateId} />
                      <input type="hidden" name="body" value={q.body} />
                      <SubmitButton className="btn btn-sm btn-ghost">تم الإرسال</SubmitButton>
                    </form>
                  </>
                ) : (
                  <form action={queueInAppAction}>
                    <input type="hidden" name="student_id" value={q.studentId} />
                    <input type="hidden" name="template_id" value={q.templateId} />
                    <input type="hidden" name="body" value={q.body} />
                    <input type="hidden" name="title" value={q.templateTitle} />
                    <SubmitButton className="btn btn-sm btn-primary">ابعت كإشعار</SubmitButton>
                  </form>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="wa-grid">
        <section data-sec="templates" className="card" id="wa-compose">
          <div className="card-head"><h2>الرسالة</h2><span className="xs muted">اكتب مرة، وتستخدمها في كل الأتمتة</span></div>
          <div className="card-body">
            <form action={saveTemplateAction} className="wa-form">
              <label className="field">
                <span className="label">اسم الرسالة</span>
                <input className="input" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required />
              </label>
              <label className="field">
                <span className="label">النص</span>
                <textarea className="textarea" name="body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={900} required />
              </label>
              <div className="wa-vars">
                {WA_VARIABLES.map((v) => (
                  <button key={v.key} type="button" className="wa-var" onClick={() => setBody((b) => `${b}{{${v.key}}}`)} title={v.label}>
                    {v.label}
                  </button>
                ))}
              </div>
              <label className="field">
                <span className="label">لمين</span>
                <StyledSelect className="select" name="audience" defaultValue="student">
                  {WA_RECIPIENTS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </StyledSelect>
              </label>
              {risky ? (
                <p className="wa-warn">الرسالة فيها كود أو باسورد. الأكواد ممنوعة تتبعت في رسالة حرة — بتوصل من شاشة الدخول بس.</p>
              ) : null}
              {risky ? <button type="button" className="btn btn-primary btn-sm" disabled>حفظ الرسالة</button> : <SubmitButton className="btn btn-primary btn-sm">حفظ الرسالة</SubmitButton>}
            </form>
          </div>
        </section>

        <section data-sec="templates" className="card wa-phone-card">
          <div className="card-head"><h2>شكلها على الموبايل</h2><span className="xs muted">بالمتغيرات الحقيقية</span></div>
          <div className="card-body">
            <div className="wa-phone">
              <div className="wa-phone-top">
                <span className="wa-avatar">{(ownerName || "ن").slice(0, 1)}</span>
                <span className="wa-phone-name">{ownerName}</span>
              </div>
              <div className="wa-phone-body">
                <div className="wa-bubble">
                  {preview.split("\n").map((line, i) => <p key={i}>{line || "\u00a0"}</p>)}
                  <span className="wa-time">10:15 ص ✓✓</span>
                </div>
              </div>
            </div>
            {students.length ? (
              <div className="wa-send">
                <label className="field">
                  <span className="label">جرّبها على طالب حقيقي</span>
                  <StyledSelect className="select" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                    {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                  </StyledSelect>
                </label>
                <a className="btn btn-primary btn-sm" href={waHref} target="_blank" rel="noreferrer">افتح واتساب وابعت</a>
                <form action={markSentAction} className="wa-inline">
                  <input type="hidden" name="student_id" value={studentId} />
                  <input type="hidden" name="body" value={body} />
                  <input type="hidden" name="values" value={JSON.stringify({ student_name: chosen?.full_name?.split(" ")[0] ?? "", teacher_name: ownerName })} />
                  <SubmitButton className="btn btn-ghost btn-sm">سجّل إنك بعتّ</SubmitButton>
                </form>
              </div>
            ) : (
              <p className="small muted">مفيش طلاب مرتبطين بيك لسه، فالرسالة هتتجرّب على رقمك من الكارت اللي فوق.</p>
            )}
          </div>
        </section>
      </div>

      <section data-sec="templates" className="card">
        <div className="card-head"><h2>رسائلك</h2><span className="row gap-8" style={{ alignItems: "center" }}><span className="xs muted">{countN(templates.length, "message")}</span><a className="btn btn-sm btn-outline" href="#wa-compose">رسالة جديدة</a></span></div>
        <div className="card-body wa-list">
          {templates.length === 0 ? (
            <div className="stack gap-8" style={{ padding: "6px 2px 10px" }}>
              <p className="small muted" style={{ margin: 0 }}>مفيش رسائل محفوظة. اكتب رسالتك مرة واحدة، وتبقى جاهزة لكل إرسال وأتمتة.</p>
              <div><a className="btn btn-primary btn-sm" href="#wa-compose">رسالة جديدة</a></div>
            </div>
          ) : null}
          {templates.map((t) => (
            <div key={t.id} className={`wa-row ${t.is_on ? "" : "is-off"}`}>
              <span className="wa-row-text">
                <span className="strong small">{t.title}</span>
                <span className="xs muted">{t.body.slice(0, 70)}…</span>
              </span>
              <form action={toggleTemplateAction}>
                <input type="hidden" name="id" value={t.id} />
                <SubmitButton className="btn btn-sm btn-outline">{t.is_on ? "إيقاف" : "تشغيل"}</SubmitButton>
              </form>
              <form action={deleteTemplateAction}>
                <input type="hidden" name="id" value={t.id} />
                <SubmitButton className="btn btn-sm btn-ghost">حذف</SubmitButton>
              </form>
            </div>
          ))}
        </div>
      </section>

      <section data-sec="templates" className="card" id="wa-automation">
        <div className="card-head"><h2>الأتمتة</h2><span className="row gap-8" style={{ alignItems: "center" }}><span className="xs muted">{automations.filter((a) => a.is_on).length} شغالة</span><a className="btn btn-sm btn-outline" href="#wa-automation">أتمتة جديدة</a></span></div>
        <div className="card-body">
          {templates.length === 0 ? (
            <div className="stack gap-8" style={{ padding: "6px 2px 10px" }}>
              <p className="small muted" style={{ margin: 0 }}>احفظ رسالة الأول، وبعدين اربطها بميعاد عشان تخرج لوحدها.</p>
              <div><a className="btn btn-primary btn-sm" href="#wa-automation">أتمتة جديدة</a></div>
            </div>
          ) : (
            <form action={saveAutomationAction} className="wa-form wa-form-grid">
              <label className="field">
                <span className="label">امتى</span>
                <StyledSelect className="select" name="trigger_key" defaultValue="before_lecture">
                  {WA_TRIGGERS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </StyledSelect>
              </label>
              <label className="field">
                <span className="label">التوقيت</span>
                <input className="input" name="timing" placeholder="قبلها بيوم، أو بعد الامتحان بساعة" />
              </label>
              <label className="field">
                <span className="label">الرسالة</span>
                <StyledSelect className="select" name="message_id" defaultValue={templates[0].id}>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </StyledSelect>
              </label>
              <label className="field">
                <span className="label">لمين</span>
                <StyledSelect className="select" name="recipient" defaultValue="student">
                  {WA_RECIPIENTS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </StyledSelect>
              </label>
              {kind !== "admin" && courses.length ? (
                <label className="field">
                  <span className="label">كورس معيّن</span>
                  <StyledSelect className="select" name="course_id" defaultValue="">
                    <option value="">كل الكورسات</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </StyledSelect>
                </label>
              ) : null}
              <SubmitButton className="btn btn-primary btn-sm">أضف الأتمتة</SubmitButton>
            </form>
          )}
          <div className="wa-list">
            {automations.map((a) => (
              <div key={a.id} className={`wa-row ${a.is_on ? "" : "is-off"}`}>
                <span className="wa-row-text">
                  <span className="strong small">{TRIGGER_LABEL[a.trigger_key] ?? a.trigger_key}{a.timing ? ` — ${a.timing}` : ""}</span>
                  <span className="xs muted">
                    {templates.find((t) => t.id === a.message_id)?.title ?? "رسالة محذوفة"} · {RECIPIENT_LABEL[a.recipient] ?? a.recipient}
                  </span>
                </span>
                <form action={toggleAutomationAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <SubmitButton className="btn btn-sm btn-outline">{a.is_on ? "إيقاف" : "تشغيل"}</SubmitButton>
                </form>
                <form action={deleteAutomationAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <SubmitButton className="btn btn-sm btn-ghost">حذف</SubmitButton>
                </form>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section data-sec="log" className="card">
        <div className="card-head"><h2>سجل الرسائل</h2><span className="xs muted">آخر {log.length}</span></div>
        <div className="card-body wa-list">
          {log.length === 0 ? <p className="small muted">لسه مفيش رسائل خرجت.</p> : null}
          {log.map((l) => (
            <div key={l.id} className="wa-row">
              <span className="wa-row-text">
                <span className="strong small">{l.student_name ?? "طالب"}</span>
                <span className="xs muted">{l.body.slice(0, 80)}</span>
              </span>
              <span className="xs muted">{arabicTime(l.sent_at)}</span>
              <span className={`wa-pill ${l.status === "sent" ? "is-on" : ""}`}>{l.status === "sent" ? "خرجت" : l.status}</span>
            </div>
          ))}
        </div>
      </section>

      {kind === "admin" ? (
        <section data-sec="number" className="card">
          <div className="card-head"><h2>مفتاح الإيقاف</h2><span className={`wa-pill ${kill ? "" : "is-on"}`}>{kill ? "موقوف" : "شغال"}</span></div>
          <div className="card-body">
            <p className="small muted">بيوقف كل رسائل واتساب على المنصة، لكل المدرسين وأصحاب الحسابات، من غير ما حد يفقد إعداداته.</p>
            <form action={killSwitchAction}>
              <input type="hidden" name="on" value={kill ? "0" : "1"} />
              <SubmitButton className={`btn btn-sm ${kill ? "btn-primary" : "btn-outline"}`}>{kill ? "شغّل الرسائل تاني" : "أوقف كل الرسائل"}</SubmitButton>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}
