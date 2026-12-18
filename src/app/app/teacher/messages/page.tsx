import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { DateField } from "@/components/DateField";
import { requireRoles } from "@/lib/access";
import { ar, countN } from "@/lib/format";
import { creditsSummary } from "@/lib/credits";
import { AUDIENCES, MESSAGE_TEMPLATES, audienceFor, audienceLabel, listScheduled, renderFor, teacherCourses, teacherSupport } from "@/lib/wa-outreach";
import { sendMode, outgoingUrl } from "@/lib/send-channel";
import { cancelScheduleAction, clearWhatsAppNumberAction, markMessageSentAction, saveWhatsAppNumberAction, scheduleMessagesAction, testWhatsAppNumberAction } from "./actions";
import { WhatsAppStudio } from "@/components/WhatsAppStudio";
import { buildQueue, queueCounts } from "@/lib/wa-sender";
import { connectionCredentials, connectionTokenTail, getConnection, killSwitchOn, listAutomations, listLog, listTemplates } from "@/lib/whatsapp-store";
import { all } from "@/lib/db";

export default async function TeacherMessagesPage({ searchParams }: {
  searchParams: Promise<{ tested?: string; saved?: string; scheduled?: string; tab?: string; audience?: string; courseId?: string; template?: string; body?: string; sent?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team"], "/app/teacher/messages");
  const courses = teacherCourses(user.id);
  const credits = creditsSummary(user.id, "whatsapp");
  const audience = sp.audience && AUDIENCES.some((a) => a.key === sp.audience) ? sp.audience : "";
  const courseId = sp.courseId ?? "";
  const template = MESSAGE_TEMPLATES.find((t) => t.key === sp.template);
  const body = sp.body ?? template?.body ?? "";
  const recipients = audience ? audienceFor(user.id, audience, courseId || null) : [];
  const support = teacherSupport(user.id);
  const scheduled = listScheduled(user.id);
  const creds = connectionCredentials(user.id);
  const mode = sendMode(creds);
  const tokenTail = connectionTokenTail(user.id);
  const tab = ["send", "templates", "log", "number"].includes(sp.tab ?? "") ? String(sp.tab) : "send";
  const studioStudents = all<any>(
    `SELECT DISTINCT u.id, u.full_name, u.phone FROM enrollments e
       JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.student_user_id
      WHERE c.teacher_user_id = ? ORDER BY u.full_name LIMIT 200`, user.id);
  const studio = tab === "send" || tab === "number" ? null : (
    <div className="wa-wrap" data-tab={tab}>
      <WhatsAppStudio
        kind="teacher"
        ownerName={user.full_name}
        connection={getConnection(user.id) ?? null}
        templates={listTemplates(user.id)}
        automations={listAutomations(user.id)}
        log={listLog(user.id)}
        kill={killSwitchOn()}
        students={studioStudents}
        courses={courses}
        queue={buildQueue(user.id, "teacher")}
        queueInfo={queueCounts(user.id, "teacher")}
      />
    </div>
  );

  return (
    <div className="page stack gap-16">
      <PageHead title="الرسايل" sub="تختار مين يوصله، تكتب الرسالة مرة، وتبعت لكل طالب على واتساب — والرصيد بينقص واحد لكل رسالة." />
      <div className="wa-tabs">
        <a href="/app/teacher/messages?tab=send" className={tab === "send" ? "is-on" : ""}>إرسال</a>
        <a href="/app/teacher/messages?tab=templates" className={tab === "templates" ? "is-on" : ""}>القوالب</a>
        <a href="/app/teacher/messages?tab=log" className={tab === "log" ? "is-on" : ""}>السجل</a>
        <a href="/app/teacher/messages?tab=number" className={tab === "number" ? "is-on" : ""}>إعدادات الرقم</a>
      </div>
      {sp.saved ? <Alert tone="success">رقمك محفوظ، والإرسال بقى من رقمك انت.</Alert> : null}
      {sp.tested ? <Alert tone="success">الاتصال بميتا شغال — البيانات صح.</Alert> : null}
      {sp.scheduled ? <Alert tone="success">الرسايل اتحفظت في المجدول، وبتظهر جاهزة أول ما ميعادها يجي.</Alert> : null}
      {sp.sent ? <Alert tone="success">الرسالة اتسجلت إنها خرجت، ونقص واحد من الرصيد.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      {tab === "send" ? (<>
      <div className="card card-pad">
        <div className="row between wrap gap-8">
          <span className="strong">رصيدك</span>
          <span className="small">
            {credits ? <>فاضل <span className="strong">{ar(credits.remaining)}</span> من {ar(credits.total)} رسالة · {credits.statusText}</> : "مفيش رصيد واتساب — اطلب باقة من صفحة المساحة والرسائل."}
          </span>
        </div>
        <p className="xs muted" style={{ margin: "8px 0 0" }}>
          {mode === "manual"
            ? "الإرسال دلوقتي بضغطة من واتسابك: بتفتح الرسالة جاهزة وتبعت. أول ما رقم المنصة يتوفر، نفس الصفحة هتبعت من المنصة على طول."
            : "الإرسال من رقم المنصة."}
        </p>
      </div>

      <form className="card card-pad stack gap-12" method="get">
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
          <label className="field">
            <span className="label">مين يوصله؟</span>
            <select className="input" name="audience" defaultValue={audience}>
              <option value="">اختار القايمة</option>
              {AUDIENCES.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </select>
            <span className="hint">{AUDIENCES.find((a) => a.key === audience)?.hint ?? "كل قايمة بتستثني اللي رفضوا استقبال رسايل واتساب."}</span>
          </label>
          <label className="field">
            <span className="label">كورس (اختياري)</span>
            <select className="input" name="courseId" defaultValue={courseId}>
              <option value="">كل الكورسات</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
        </div>
        <label className="field">
          <span className="label">الرسالة</span>
          <select className="input" name="template" defaultValue={template?.key ?? ""}>
            <option value="">رسالة حرة</option>
            {MESSAGE_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
          <span className="hint">المتغيرات: {"{{student_name}}"} لاسم الطالب و{"{{course_name}}"} لاسم الكورس — بتتملي لوحدها.</span>
        </label>
        <label className="field">
          <span className="label">نص الرسالة</span>
          <textarea className="input" name="body" rows={3} defaultValue={body} placeholder="اكتب رسالتك أو اختار قالب فوق" />
        </label>
        <div className="msg-when-row">
          <div className="field">
            <span className="label">وقت الإرسال</span>
            <div className="msg-when">
              <DateField name="sendDate" placeholder="يوم الإرسال" />
              <select className="input" name="sendHour" defaultValue="">
                <option value="">الساعة</option>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={String(h)}>{ar(h)}:00</option>)}
              </select>
            </div>
            <span className="hint">سيبه فاضي للإرسال دلوقتي. لو حددت يوم وساعة، الرسايل بتتحفظ في المجدول وتظهر جاهزة في ميعادها.</span>
          </div>
        </div>
        <div className="msg-actions">
          <SubmitButton className="btn btn-primary">اعرض المستلمين</SubmitButton>
          <button className="btn btn-outline" type="submit" formAction={scheduleMessagesAction}>احفظ في المجدول</button>
        </div>
      </form>

      {audience ? (
        <div className="card">
          <div className="card-head"><h3>المستلمون</h3><span className="xs muted">{recipients.length === 0 ? "لا أحد" : countN(recipients.length, "student")}</span></div>
          <div className="card-body stack gap-8">
            {recipients.length === 0 ? <p className="small muted">مفيش حد في القايمة دي.</p> : null}
            {recipients.map((r) => {
              const text = renderFor(body, r.name, r.courseTitle, support);
              return (
                <div key={`${r.userId}-${r.courseTitle}`} className="soft-panel stack gap-8" style={{ padding: "12px 14px" }}>
                  <div className="row between wrap gap-8">
                    <span className="stack gap-2">
                      <span className="small strong">{r.name}</span>
                      <span className="xs muted">{r.courseTitle}</span>
                    </span>
                    <span className="row gap-6 wrap">
                      <a className="btn btn-outline btn-sm" href={outgoingUrl(r.phone, text)} target="_blank" rel="noreferrer">افتح واتساب</a>
                      <form action={markMessageSentAction}>
                        <input type="hidden" name="studentId" value={r.userId} />
                        <input type="hidden" name="phone" value={r.phone} />
                        <input type="hidden" name="body" value={text} />
                        <input type="hidden" name="audience" value={audience} />
                        <input type="hidden" name="courseId" value={courseId} />
                        <SubmitButton className="btn btn-primary btn-sm">تم الإرسال</SubmitButton>
                      </form>
                    </span>
                  </div>
                  <p className="xs muted" style={{ margin: 0 }}>{text}</p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {scheduled.length ? (
        <div className="card">
          <div className="card-head"><h3>المجدول</h3><span className="xs muted">{countN(scheduled.length, "message")}</span></div>
          <div className="card-body stack gap-8">
            {scheduled.map((row) => {
              const due = new Date(row.send_at).getTime() <= Date.now();
              return (
                <div key={row.id} className="soft-panel row between wrap gap-8" style={{ padding: "10px 12px", alignItems: "center" }}>
                  <span className="stack gap-2">
                    <span className="small strong">{audienceLabel(row.audience)} · {due ? "جاهزة للإرسال" : "مستنية ميعادها"}</span>
                    <span className="xs muted">{row.body.slice(0, 70)}…</span>
                  </span>
                  <span className="row gap-6 wrap">
                    <a className="btn btn-outline btn-sm" href={`/app/teacher/messages?audience=${row.audience}${row.course_id ? `&courseId=${row.course_id}` : ""}&body=${encodeURIComponent(row.body)}`}>افتح القايمة</a>
                    <form action={cancelScheduleAction}>
                      <input type="hidden" name="scheduleId" value={row.id} />
                      <SubmitButton className="btn btn-ghost btn-sm">إلغاء</SubmitButton>
                    </form>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      </>) : tab === "number" ? (
        <div className="card card-pad stack gap-12">
          <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
            <span className="strong">رقم واتساب بتاعك</span>
            <span className={`badge ${creds ? "badge-success" : ""}`}>{creds ? "مربوط" : "مش مربوط"}</span>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            رسوم الرسايل بتتحسب على حسابك انت عند ميتا، مش على نلمها.
          </p>
          {creds ? (
            <div className="soft-panel stack gap-6" style={{ padding: "12px 14px" }}>
              <span className="small">رقم الهاتف: <span className="strong mono">{creds.phoneNumberId}</span></span>
              <span className="small">التوكن: <span className="mono">••••{tokenTail ?? ""}</span></span>
            </div>
          ) : null}
          <form action={saveWhatsAppNumberAction} className="stack gap-10">
            <label className="field">
              <span className="label">Phone Number ID</span>
              <input className="input" name="phoneNumberId" dir="ltr" defaultValue={creds?.phoneNumberId ?? ""} placeholder="من لوحة ميتا" />
              <span className="hint">الرقم اللي ميتا بتديه لك لحساب واتساب بزنس.</span>
            </label>
            <label className="field">
              <span className="label">Access Token</span>
              <input className="input" name="accessToken" type="password" dir="ltr" autoComplete="off" placeholder={creds ? "اكتب توكن جديد لو عايز تغيّره" : "التوكن الدائم من ميتا"} />
              <span className="hint">بيتخزن مشفّر، ومش بيظهر تاني بعد الحفظ — بنعرض آخر 4 حروف بس.</span>
            </label>
            <div className="msg-actions">
              <SubmitButton className="btn btn-primary">احفظ الرقم</SubmitButton>
              <button className="btn btn-outline" type="submit" formAction={testWhatsAppNumberAction}>اختبر الاتصال</button>
            </div>
          </form>
          {creds ? (
            <form action={clearWhatsAppNumberAction}>
              <SubmitButton className="btn btn-ghost btn-sm" confirm="تشيل رقمك وتوكنك من المنصة؟">افصل الرقم</SubmitButton>
            </form>
          ) : null}
        </div>
      ) : studio}
    </div>
  );
}
