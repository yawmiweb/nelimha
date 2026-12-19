import { Alert, PageHead, Price } from "@/components/ui";
import { SupportFooter } from "@/components/SupportFooter";
import { SubmitButton } from "@/components/SubmitButton";
import { DateField } from "@/components/DateField";
import { requireTeacherArea } from "@/lib/access";
import { ar, countN, fmtDate } from "@/lib/format";
import { creditsSummary } from "@/lib/credits";
import { AUDIENCES, MESSAGE_TEMPLATES, audienceFor, audienceLabel, createGroup, deleteGroup, gradesFor, groupMembers, listScheduled, renderBody, sendStats, teacherAssessments, teacherCourses, teacherGroups, teacherSupport } from "@/lib/wa-outreach";
import { activeService, canUse, levelDef, levelForFeature, levelName, levelsForSale, teacherService } from "@/lib/wa-service";
import { sendMode, outgoingUrl } from "@/lib/send-channel";
import { cancelScheduleAction, clearWhatsAppNumberAction, createGroupAction, deleteGroupAction, openWhatsAppAction, saveWhatsAppNumberAction, scheduleMessagesAction, testWhatsAppNumberAction } from "./actions";
import { WhatsAppStudio } from "@/components/WhatsAppStudio";
import { WaQueueCard } from "@/components/WaQueueCard";
import { buildQueue, queueCounts } from "@/lib/wa-sender";
import { connectionCredentials, connectionTokenTail, getConnection, killSwitchOn, listAutomations, listLog, listTemplates } from "@/lib/whatsapp-store";
import { all } from "@/lib/db";

/** شاشة الخدمة لما المدرس مش مشترك: المستويات وأسعارها وطلب التفعيل. */
function ServiceGate({ levels, current }: { levels: ReturnType<typeof levelsForSale>; current: ReturnType<typeof teacherService> }) {
  const state = current?.status;
  return (
    <div className="svc-gate">
      <div className="card card-pad stack gap-8">
        <span className="strong">{state === "paused" ? "خدمة الرسايل موقوفة على حسابك" : state === "expired" ? "اشتراك خدمة الرسايل انتهى" : "خدمة رسايل واتساب مش شغالة على حسابك"}</span>
        <p className="small muted" style={{ margin: 0 }}>
          {state === "expired" || state === "paused"
            ? "جدّد الاشتراك من صفحة المساحة والرسائل، وهيشتغل تاني أول ما الإدارة تعتمده."
            : "اختار المستوى اللي يناسبك من تحت واطلبه، والإدارة بتفعّله. رسوم الرسايل نفسها بتتحسب على حسابك انت عند ميتا، مش على نلمها."}
        </p>
      </div>
      <div className="planx-grid">
        {levels.map((l) => (
          <section className="planx" key={l.key}>
            <div className="planx-badge-slot" />
            <h3 className="planx-name">{l.name_ar}</h3>
            <p className="planx-desc">{l.tagline}</p>
            <div className="planx-price">
              {l.price_cents > 0 ? <Price cents={l.price_cents} className="planx-amount" /> : null}
              {l.price_cents > 0 ? <i>{l.months === 1 ? "شهريًا" : `كل ${ar(l.months)} شهور`}</i> : <i className="is-missing">السعر لسه متحدد</i>}
            </div>
            <a className="btn btn-primary btn-block" href="/app/teacher/storage">اختار المستوى</a>
            <div className="planx-list-title">اللي فيه</div>
            <ul className="planx-feats">{l.features.map((f) => <li key={f}>{f}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default async function TeacherMessagesPage({ searchParams }: {
  searchParams: Promise<{ tested?: string; saved?: string; scheduled?: string; tab?: string; audience?: string; courseId?: string; template?: string; body?: string; sent?: string; error?: string; assessment?: string; groupName?: string; edit?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/messages", ["teacher", "teacher_team"]);
  const courses = teacherCourses(user.id);
  const credits = creditsSummary(user.id, "whatsapp");
  // القوايم الجاهزة + المجموعات المخصصة (group:<id>) كلهم مستلمين صالحين.
  const audience = sp.audience && (AUDIENCES.some((a) => a.key === sp.audience) || sp.audience.startsWith("group:")) ? sp.audience : "";
  const courseId = sp.courseId ?? "";
  const template = MESSAGE_TEMPLATES.find((t) => t.key === sp.template);
  const body = sp.body ?? template?.body ?? "";
  const recipients = audience ? audienceFor(user.id, audience, courseId || null) : [];
  const support = teacherSupport(user.id);
  const scheduled = listScheduled(user.id);
  const creds = connectionCredentials(user.id);
  const mode = sendMode(creds);
  const tokenTail = connectionTokenTail(user.id);
  const tab = ["send", "templates", "log", "scheduled", "number"].includes(sp.tab ?? "") ? String(sp.tab) : "send";
  // مستوى الخدمة: كل ميزة بتتفتح بمستوى، والقفل بيقول المستوى اللي بيفتحها.
  const svc = teacherService(user.id);
  const live = activeService(user.id);
  const on = (f: Parameters<typeof canUse>[1]) => Boolean(live) && canUse(user.id, f);
  const groups = on("groups") ? teacherGroups(user.id) : [];
  // تعديل مجموعة: نفس الفورم بيتحمّل فيها اسمها وأعضاؤها.
  const editGroup = on("groups") && sp.edit ? groups.find((g) => g.id === sp.edit) ?? null : null;
  const editMembers = editGroup ? new Set(groupMembers(user.id, editGroup.id)) : null;
  const assessments = on("results") ? teacherAssessments(user.id) : [];
  const assessmentId = sp.assessment ?? "";
  const gradeMap = assessmentId && on("results") ? gradesFor(user.id, assessmentId) : null;
  const stats = on("stats") ? sendStats(user.id) : null;
  // «اتبعت» حالة مش زرار: بنقراها من سجل الرسايل نفسه لآخر يوم.
  const sentToday = new Set(
    all<any>(`SELECT DISTINCT student_user_id AS id FROM wa_log WHERE owner_user_id = ? AND status = 'sent' AND sent_at >= ?`,
      user.id, new Date(Date.now() - 864e5).toISOString()).map((r: any) => String(r.id))
  );
  const AUD_FEATURE = { low_scores: "performance", inactive: "followup", missing_homework: "followup" } as const;
  const audienceOptions = AUDIENCES.filter((a) => !a.level || on(AUD_FEATURE[a.key as keyof typeof AUD_FEATURE] ?? "manual"));
  const lockedAudiences = AUDIENCES.filter((a) => a.level && !audienceOptions.includes(a));
  const studioStudents = all<any>(
    `SELECT DISTINCT u.id, u.full_name, u.phone FROM enrollments e
       JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.student_user_id
      WHERE c.teacher_user_id = ? ORDER BY u.full_name LIMIT 200`, user.id);
  const studio = tab === "send" || tab === "number" || tab === "scheduled" ? null : (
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

  const alerts = (<>
    {sp.saved ? <Alert tone="success">رقمك محفوظ، والإرسال بقى من رقمك انت.</Alert> : null}
    {sp.tested ? <Alert tone="success">الاتصال بميتا شغال، البيانات صح.</Alert> : null}
    {sp.scheduled ? <Alert tone="success">الرسايل اتحفظت في المجدول، وبتظهر جاهزة أول ما ميعادها يجي.</Alert> : null}
    {sp.sent ? <Alert tone="success">الرسالة اتسجلت إنها خرجت.</Alert> : null}
    {sp.groupName ? <Alert tone="success">المجموعة «{sp.groupName}» اتحفظت، وبقت في قايمة المستلمين.</Alert> : null}
    {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}
  </>);

  // مفيش خدمة شغالة: الصفحة بتعرض المستويات وطلب التفعيل بدل صندوق إرسال ميت.
  if (!live) {
    return (
      <div className="page stack gap-16">
        <PageHead title="الرسايل" sub="خدمة رسايل واتساب لطلابك، اشتراك على الخدمة، ورسوم الرسايل على حسابك انت عند ميتا." />
        {alerts}
        <ServiceGate levels={levelsForSale()} current={svc} />
      </div>
    );
  }

  return (
    <div className="page stack gap-16">
      <PageHead title="الرسايل" sub="تختار مين يوصله، تكتب الرسالة مرة، وتبعتها لكل طالب أو ولي أمر على واتساب." />
      <div className="svc-bar">
        <span className="svc-bar-main">
          <span className="svc-bar-name">مستوى {live.level_name}</span>
          {live.ends_at ? <span className="svc-bar-meta">شغال لحد {fmtDate(live.ends_at)}</span> : <span className="svc-bar-meta">من غير تاريخ انتهاء</span>}
        </span>
        <a className="btn btn-outline btn-sm" href="/app/teacher/storage">{live.level === "pro" ? "إدارة الاشتراك" : "رقّي المستوى"}</a>
      </div>
      <div className="wa-tabs">
        <a href="/app/teacher/messages?tab=send" className={tab === "send" ? "is-on" : ""}>إرسال</a>
        <a href="/app/teacher/messages?tab=templates" className={tab === "templates" ? "is-on" : ""}>القوالب</a>
        <a href="/app/teacher/messages?tab=scheduled" className={tab === "scheduled" ? "is-on" : ""}>الجدولة{scheduled.length ? ` (${scheduled.length})` : ""}</a>
        <a href="/app/teacher/messages?tab=log" className={tab === "log" ? "is-on" : ""}>السجل</a>
        <a href="/app/teacher/messages?tab=number" className={tab === "number" ? "is-on" : ""}>إعدادات الرقم</a>
      </div>
      {alerts}

      {tab === "send" ? (<>
      <WaQueueCard queue={buildQueue(user.id, "teacher")} info={queueCounts(user.id, "teacher")} />

      <form className="card card-pad stack gap-12" method="get">
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
          <label className="field">
            <span className="label">مين يوصله؟</span>
            <select className="input" name="audience" defaultValue={audience}>
              <option value="">اختار القايمة</option>
              {audienceOptions.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              {groups.length ? <optgroup label="مجموعاتي">{groups.map((g) => <option key={g.id} value={`group:${g.id}`}>{g.name} · {countN(g.members, "student")}</option>)}</optgroup> : null}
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
          {on("results") ? (
            <label className="field">
              <span className="label">نتيجة امتحان (اختياري)</span>
              <select className="input" name="assessment" defaultValue={assessmentId}>
                <option value="">من غير درجة</option>
                {assessments.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
              <span className="hint">لو اخترت امتحان، {"{{grade}}"} و{"{{max}}"} بيتملوا بدرجة كل طالب لوحده.</span>
            </label>
          ) : null}
        </div>
        <label className="field">
          <span className="label">الرسالة</span>
          <select className="input" name="template" defaultValue={template?.key ?? ""}>
            <option value="">رسالة حرة</option>
            {MESSAGE_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
          <span className="hint">المتغيرات: {"{{student_name}}"} لاسم الطالب و{"{{course_name}}"} لاسم الكورس، بتتملي لوحدها.</span>
        </label>
        <label className="field">
          <span className="label">نص الرسالة</span>
          <textarea className="input" name="body" rows={3} defaultValue={body} placeholder="اكتب رسالتك أو اختار قالب فوق" />
        </label>
        {on("schedule") ? (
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
              <span className="hint">سيبه فاضي للإرسال دلوقتي. لو حددت يوم وساعة، الرسالة بتتحفظ في المجدول وبتخرج لوحدها في ميعادها، حتى لو الصفحة مقفولة. ولو رقمك مش مربوط بميتا، هيوصلك إشعار إنها مستنية تبعتها بنفسك.</span>
            </div>
          </div>
        ) : (
          <div className="svc-lock">
            <span><b>جدولة الرسائل</b> متاحة في مستوى {levelForFeature("schedule").name_ar}</span>
            <a className="btn btn-outline btn-sm" href="/app/teacher/storage">شوف المستويات</a>
          </div>
        )}
        <div className="msg-actions">
          <SubmitButton className="btn btn-primary">اعرض المستلمين</SubmitButton>
          {on("schedule") ? <button className="btn btn-outline" type="submit" formAction={scheduleMessagesAction}>احفظ في المجدول</button> : null}
        </div>
      </form>

      {audience ? (
        <div className="card">
          <div className="card-head"><h3>المستلمون</h3><span className="xs muted">{recipients.length === 0 ? "لا أحد" : countN(recipients.length, "student")}</span></div>
          <div className="card-body stack gap-8">
            {recipients.length === 0 ? <p className="small muted">مفيش حد في القايمة دي.</p> : null}
            {recipients.map((r) => {
              const g = gradeMap?.get(r.userId);
              // المعاينة بنص الرسالة بس، سطر الدعم بيتعرض مرة واحدة تحت الكروت.
              const preview = renderBody(body, r.name, r.courseTitle, g ? { grade: String(g.score), max: String(g.max) } : {});
              const sent = sentToday.has(r.userId);
              return (
                <div key={`${r.userId}-${r.courseTitle}`} className="soft-panel stack gap-8" style={{ padding: "12px 14px" }}>
                  <div className="row between wrap gap-8">
                    <span className="stack gap-2">
                      <span className="row gap-8 wrap" style={{ alignItems: "center" }}>
                        <span className="small strong">{r.name}</span>
                        {sent ? <span className="badge badge-success">اتبعت</span> : null}
                      </span>
                      <span className="small" dir="ltr" style={{ unicodeBidi: "isolate", fontWeight: 600, letterSpacing: ".02em" }}>{r.phone || "مفيش رقم"}</span>
                      {r.courseTitle ? <span className="xs muted">{r.courseTitle}</span> : null}
                    </span>
                    <form action={openWhatsAppAction}>
                      <input type="hidden" name="studentId" value={r.userId} />
                      <input type="hidden" name="phone" value={r.phone} />
                      <input type="hidden" name="body" value={preview} />
                      <input type="hidden" name="audience" value={audience} />
                      <input type="hidden" name="courseId" value={courseId} />
                      <SubmitButton className="btn btn-primary btn-sm">افتح واتساب</SubmitButton>
                    </form>
                  </div>
                  {preview ? <p className="xs muted" style={{ margin: 0 }}>{preview}</p> : null}
                </div>
              );
            })}
            <SupportFooter contact={support} className="xs muted" />
          </div>
        </div>
      ) : null}
      {lockedAudiences.length ? (
        <div className="svc-lock">
          <span><b>{lockedAudiences.map((a) => a.label).join(" · ")}</b> {lockedAudiences.length === 1 ? "متاحة" : "متاحين"} في مستوى {levelForFeature("performance").name_ar}</span>
          <a className="btn btn-outline btn-sm" href="/app/teacher/storage">شوف المستويات</a>
        </div>
      ) : null}

      {stats ? (
        <div className="card">
          <div className="card-head"><h3>إحصائيات الاستخدام</h3><span className="xs muted">آخر 30 يوم</span></div>
          {stats.total === 0 ? (
            <div className="card-body"><p className="small muted" style={{ margin: 0 }}>لسه مبعتش ولا رسالة، وأول ما تبعت هتشوف أرقامك هنا.</p></div>
          ) : (
            <div className="card-body row between wrap gap-16">
              <span className="stack gap-2"><span className="strong">{ar(stats.last30)}</span><span className="xs muted">رسالة خرجت في آخر 30 يوم</span></span>
              <span className="stack gap-2"><span className="strong">{ar(stats.total)}</span><span className="xs muted">إجمالي الرسايل من الأول</span></span>
              <span className="stack gap-2"><span className="strong">{ar(stats.people)}</span><span className="xs muted">طلاب وأولياء أمور متاحين</span></span>
            </div>
          )}
        </div>
      ) : null}

      {on("groups") ? (
        <div className="card" id="groups">
          <div className="card-head"><h3>مجموعاتي</h3><span className="xs muted">{groups.length ? countN(groups.length, "group") : "مفيش مجموعات"}</span></div>
          <div className="card-body stack gap-10">
            {groups.map((g) => (
              <div key={g.id} className="soft-panel row between wrap gap-8" style={{ padding: "10px 12px", alignItems: "center" }}>
                <span className="stack gap-2"><span className="small strong">{g.name}</span><span className="xs muted">{countN(g.members, "student")}</span></span>
                <span className="row gap-6 wrap">
                  <a className="btn btn-outline btn-sm" href={`/app/teacher/messages?edit=${g.id}`}>تعديل</a>
                  <form action={deleteGroupAction}>
                    <input type="hidden" name="groupId" value={g.id} />
                    <SubmitButton className="btn btn-ghost btn-sm">امسح</SubmitButton>
                  </form>
                </span>
              </div>
            ))}
            <form action={createGroupAction} className="stack gap-12" style={{ gap: 12 }}>
              {editGroup ? <input type="hidden" name="groupId" value={editGroup.id} /> : null}
              <label className="field" style={{ margin: 0 }}>
                <span className="label">{editGroup ? "اسم المجموعة" : "اسم المجموعة الجديدة"}</span>
                <input className="input" name="groupName" placeholder="مثال: دفعة السبت" defaultValue={editGroup?.name ?? ""} />
              </label>
              <div className="field" style={{ margin: 0 }}>
                <span className="label">طلابك</span>
                <div className="soft-panel" style={{ padding: "10px 12px", maxHeight: 240, overflowY: "auto" }}>
                  <div className="stack gap-6">
                    {studioStudents.map((st: any) => (
                      <label key={st.id} className="row gap-8" style={{ alignItems: "center", fontSize: 13 }}>
                        <input type="checkbox" name="students" value={st.id} defaultChecked={editMembers ? editMembers.has(String(st.id)) : false} />
                        <span>{st.full_name}</span>
                        {st.phone ? null : <span className="xs muted">مفيش رقم</span>}
                      </label>
                    ))}
                  </div>
                </div>
                <span className="hint">المجموعة بتتحفظ بأعضائها، وبتظهر في قايمة المستلمين زي باقي القوايم.</span>
              </div>
              <div className="stack gap-8">
                <SubmitButton className="btn btn-primary btn-block">{editGroup ? "احفظ التعديل" : "احفظ المجموعة"}</SubmitButton>
                {editGroup ? <a className="btn btn-ghost btn-block" href="/app/teacher/messages#groups">إلغاء التعديل</a> : null}
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {on("team") ? (
        <div className="card card-pad row between wrap gap-10" style={{ alignItems: "center" }}>
          <span className="stack gap-2">
            <span className="strong">مساعدين وتقارير</span>
            <span className="xs muted">ضيّف مساعد وحدد صلاحياته، وشوف تقارير مفصلة عن الرسايل والطلاب.</span>
          </span>
          <span className="msg-team-actions">
            <a className="btn btn-outline btn-block" href="/app/teacher/team">المساعدين</a>
            <a className="btn btn-outline btn-block" href="/app/teacher/stats">التقارير</a>
          </span>
        </div>
      ) : (
        <div className="svc-lock">
          <span><b>إدارة المساعدين والتقارير التفصيلية</b> متاحة في مستوى {levelForFeature("team").name_ar}</span>
          <a className="btn btn-outline btn-sm" href="/app/teacher/storage">شوف المستويات</a>
        </div>
      )}

      </>) : tab === "scheduled" ? (
        scheduled.length ? (

        <div className="card">
          <div className="card-head">
            <h3>المجدول</h3>
            <span className="row gap-8 wrap">
              {!credits || credits.expired || credits.remaining === 0 ? (
                <span className="xs muted">الرصيد مش شغال، فالرسايل دي هتستنى لحد ما تجدد باقة الرسايل.</span>
              ) : null}
              <span className="xs muted">{countN(scheduled.length, "message")}</span>
            </span>
          </div>
          <div className="card-body stack gap-8">
            {scheduled.map((row) => {
              const due = new Date(row.send_at).getTime() <= Date.now();
              return (
                <div key={row.id} className="soft-panel row between wrap gap-8" style={{ padding: "10px 12px", alignItems: "center" }}>
                  <span className="stack gap-2">
                    <span className="small strong">{audienceLabel(row.audience, user.id)} · {due ? "جاهزة للإرسال" : "مستنية ميعادها"}</span>
                    <span className="xs muted">{row.body.length > 70 ? `${row.body.slice(0, 70)}…` : row.body}</span>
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
        ) : (
          <div className="card card-pad"><p className="small muted">مفيش رسايل مجدولة. حدد يوم وساعة في تبويب «إرسال» وهتلاقيها هنا مستنية ميعادها.</p></div>
        )
      ) : tab === "number" ? (
        <div className="card card-pad stack gap-8 msg-number">
          <div className="row between gap-8" style={{ alignItems: "center" }}>
            <span className="row gap-8" style={{ alignItems: "center" }}>
              <span className="strong">رقم واتساب بتاعك</span>
              <span className={`badge ${creds ? "badge-success" : ""}`}>{creds ? "مربوط" : "مش مربوط"}</span>
            </span>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            رسوم الرسايل بتتحسب على حسابك انت عند ميتا، مش على نلمها.
          </p>
          {creds ? (
            <div className="soft-panel stack gap-6" style={{ padding: "12px 14px" }}>
              <span className="small">رقم الهاتف: <span className="strong mono">{creds.phoneNumberId}</span></span>
              <span className="small">كود الوصول: <span className="mono">••••{tokenTail ?? ""}</span></span>
            </div>
          ) : null}
          <form action={saveWhatsAppNumberAction} className="stack gap-10">
            <label className="field">
              <span className="label">معرّف رقم الواتساب</span>
              <input className="input" name="phoneNumberId" dir="ltr" defaultValue={creds?.phoneNumberId ?? ""} placeholder="مثال: 123456789012345" />
              <span className="hint">الرقم اللي بيديك ميتا جنب رقم الواتساب في لوحة تطبيقك.</span>
            </label>
            <label className="field">
              <span className="label">كود الوصول الدائم</span>
              <input className="input" name="accessToken" type="password" dir="ltr" autoComplete="off" placeholder={creds ? "اكتب كود جديد لو عايز تغيّره" : "الكود الطويل اللي بيبدأ بحروف إنجليزي وأرقام"} />
              <span className="hint">بيتخزن مشفّر، ومش بيظهر تاني بعد الحفظ، بنعرض آخر 4 حروف بس.</span>
            </label>
            <div className="msg-actions">
              <SubmitButton className="btn btn-primary">احفظ الرقم</SubmitButton>
              <button className="btn btn-outline" type="submit" formAction={testWhatsAppNumberAction}>اختبر الاتصال</button>
            </div>
          </form>
          <details className="wa-how">
            <summary>إزاي تجيب البيانات دي من ميتا</summary>
            <ol>
              <li>افتح موقع مطوّري فيسبوك <span className="mono" dir="ltr">developers.facebook.com</span> واعمل تطبيق جديد من نوع «بزنس».</li>
              <li>من صفحة التطبيق اختار «إضافة منتج» وبعدين واتساب.</li>
              <li>هتلاقي «معرّف رقم الواتساب» جوه إعدادات المنتج، انسخه هنا.</li>
              <li>من إعدادات المستخدم اعمل «كود وصول دائم» وانسخه هنا.</li>
            </ol>
          </details>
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
