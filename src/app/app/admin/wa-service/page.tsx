import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { ar, fmtDate, poundsText } from "@/lib/format";
import {
  EVENT_LABELS, SERVICE_LEVELS, levelName, levelsForSale, pendingServiceRequests,
  serviceEvents, serviceSendLog, serviceSummary, serviceTeachers,
} from "@/lib/wa-service";
import { approveServiceRequestAction, pauseServiceAction, rejectServiceRequestAction, resumeServiceAction, saveLevelAction, setTeacherLevelAction } from "./actions";

function egp(cents: number) {
  const pounds = Math.round((cents ?? 0) / 100);
  return pounds === 0 ? "لسه متحدد" : poundsText(pounds);
}

const STATUS_TEXT: Record<string, string> = { active: "شغالة", expired: "منتهية", paused: "موقوفة" };

export default async function AdminWaService({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/wa-service");
  const summary = serviceSummary();
  const requests = pendingServiceRequests();
  const levels = levelsForSale();
  const teachers = serviceTeachers();
  const log = serviceSendLog(30);
  const events = serviceEvents(12);

  return (
    <div className="page">
      <PageHead title="إدارة خدمة واتساب" sub="المستويات والأسعار، تفعيل المدرسين، ومتابعة الاستهلاك والأخطاء" />
      {sp.saved ? <Alert tone="success">اتحفظ.</Alert> : null}
      {sp.error ? <Alert tone="warn">{sp.error}</Alert> : null}

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-16">
          <span className="stack gap-2"><span className="strong">{ar(summary.teachers)}</span><span className="xs muted">مدرس على المنصة</span></span>
          <span className="stack gap-2"><span className="strong">{ar(summary.active)}</span><span className="xs muted">خدمة شغالة</span></span>
          <span className="stack gap-2"><span className="strong">{ar(summary.connected)}</span><span className="xs muted">رقم مربوط بميتا</span></span>
          <span className="stack gap-2"><span className="strong">{ar(summary.pending)}</span><span className="xs muted">طلب مستني</span></span>
          <span className="stack gap-2"><span className="strong">{ar(summary.sends30)}</span><span className="xs muted">رسالة خرجت في 30 يوم</span></span>
          <span className="stack gap-2"><span className="strong">{ar(summary.err30)}</span><span className="xs muted">مرتدة في 30 يوم</span></span>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">طلبات الاشتراك الجديدة</span>
        {requests.length === 0 ? <p className="small muted" style={{ marginTop: 6 }}>مفيش طلبات مستنية.</p> : (
          <div className="stack gap-8" style={{ marginTop: 10 }}>
            {requests.map((r) => (
              <div key={r.id} className="soft-panel row between wrap gap-10" style={{ padding: "10px 12px", alignItems: "center" }}>
                <span className="stack gap-2">
                  <span className="small strong">{r.full_name} · {levelName(r.level_key)}</span>
                  <span className="xs muted">{r.phone ?? "مفيش رقم"} · {r.kind === "renew" ? "تجديد" : "اشتراك جديد"} · {fmtDate(r.created_at)}</span>
                </span>
                <span className="row gap-6 wrap">
                  <form action={approveServiceRequestAction} className="row gap-6" style={{ alignItems: "center" }}>
                    <input type="hidden" name="requestId" value={r.id} />
                    <input className="input" name="months" placeholder="شهور" defaultValue="1" style={{ maxWidth: 90 }} />
                    <SubmitButton className="btn btn-primary btn-sm">اعتمد وفعّل</SubmitButton>
                  </form>
                  <form action={rejectServiceRequestAction} className="row gap-6" style={{ alignItems: "center" }}>
                    <input type="hidden" name="requestId" value={r.id} />
                    <input className="input" name="note" placeholder="سبب الرفض" style={{ maxWidth: 160 }} />
                    <SubmitButton className="btn btn-ghost btn-sm">ارفض</SubmitButton>
                  </form>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">المستويات والأسعار</span>
        <p className="small muted" style={{ margin: "6px 0 0" }}>الميزات ثابتة في كل مستوى، واللي بتحدده هنا السعر والمدة والإتاحة.</p>
        <div className="stack gap-8" style={{ marginTop: 10 }}>
          {levels.map((l) => (
            <form key={l.key} action={saveLevelAction} className="soft-panel stack gap-8" style={{ padding: "12px 14px" }}>
              <input type="hidden" name="levelKey" value={l.key} />
              <div className="row between wrap gap-8">
                <span className="stack gap-2">
                  <span className="small strong">{l.name_ar}</span>
                  <span className="xs muted">{l.features.length} ميزة · {l.price_cents > 0 ? egp(l.price_cents) : "السعر لسه متحدد"}</span>
                </span>
                <span className="row gap-6 wrap" style={{ alignItems: "center" }}>
                  <input className="input" name="price" placeholder="السعر (ج.م)" defaultValue={l.price_cents > 0 ? String(l.price_cents / 100) : ""} style={{ maxWidth: 130 }} />
                  <input className="input" name="months" placeholder="شهور" defaultValue={String(l.months)} style={{ maxWidth: 90 }} />
                  <label className="row gap-6" style={{ alignItems: "center", fontSize: 13 }}>
                    <input type="checkbox" name="isActive" value="1" defaultChecked={!!l.is_active} />
                    <span>متاح للبيع</span>
                  </label>
                  <SubmitButton className="btn btn-outline btn-sm">حفظ</SubmitButton>
                </span>
              </div>
              <ul className="planx-feats">{l.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </form>
          ))}
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">المدرسين: التفعيل والربط والاستهلاك</span>
        <div className="stack gap-8" style={{ marginTop: 10 }}>
          {teachers.map((t) => {
            const expired = !!t.ends_at && new Date(t.ends_at).getTime() <= Date.now();
            const state = !t.level_key ? "مفيش خدمة" : expired ? "منتهية" : STATUS_TEXT[String(t.svc_status ?? "")] ?? "شغالة";
            return (
              <div key={t.id} className="soft-panel stack gap-8" style={{ padding: "12px 14px" }}>
                <div className="row between wrap gap-8">
                  <span className="stack gap-2">
                    <span className="small strong">{t.full_name}</span>
                    <span className="xs muted">{t.phone ?? "مفيش رقم"} · {t.level_key ? levelName(t.level_key) : "من غير مستوى"} · {state}{t.ends_at ? ` لحد ${fmtDate(t.ends_at)}` : ""}</span>
                  </span>
                  <span className="stack gap-2" style={{ textAlign: "left" }}>
                    <span className="xs muted">{t.phone_number_id ? `رقم مربوط ••••${t.token_tail ?? ""}` : "مفيش رقم مربوط"}</span>
                    <span className="xs muted">{ar(Number(t.sends30))} رسالة في 30 يوم · {ar(Number(t.err30))} مرتدة · {t.last_send ? `آخر إرسال ${fmtDate(t.last_send)}` : "مفيش إرسال"}</span>
                  </span>
                </div>
                <div className="row between wrap gap-8" style={{ alignItems: "center" }}>
                  <form action={setTeacherLevelAction} className="row gap-6 wrap" style={{ alignItems: "center" }}>
                    <input type="hidden" name="teacherId" value={t.id} />
                    <select className="input" name="levelKey" defaultValue={t.level_key ?? "basic"} style={{ maxWidth: 150 }}>
                      {SERVICE_LEVELS.map((l) => <option key={l.key} value={l.key}>{l.name_ar}</option>)}
                    </select>
                    <input className="input" name="months" placeholder="شهور" defaultValue="1" style={{ maxWidth: 90 }} />
                    <SubmitButton className="btn btn-outline btn-sm">{t.level_key ? "جدّد / غيّر" : "فعّل"}</SubmitButton>
                  </form>
                  {t.level_key ? (
                    <span className="row gap-6 wrap">
                      {String(t.svc_status) === "paused" ? (
                        <form action={resumeServiceAction}>
                          <input type="hidden" name="teacherId" value={t.id} />
                          <SubmitButton className="btn btn-outline btn-sm">رجّع الخدمة</SubmitButton>
                        </form>
                      ) : (
                        <form action={pauseServiceAction} className="row gap-6" style={{ alignItems: "center" }}>
                          <input type="hidden" name="teacherId" value={t.id} />
                          <input className="input" name="note" placeholder="سبب الإيقاف" style={{ maxWidth: 150 }} />
                          <SubmitButton className="btn btn-ghost btn-sm">أوقف الخدمة</SubmitButton>
                        </form>
                      )}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-head"><h3>سجل الإرسال والأخطاء</h3><span className="xs muted">آخر {ar(log.length)} عملية</span></div>
        <div className="card-body stack gap-6">
          {log.length === 0 ? <p className="small muted">مفيش عمليات إرسال لسه.</p> : log.map((row: any) => (
            <div key={row.id} className="row between wrap gap-8" style={{ fontSize: 13 }}>
              <span className="stack gap-2">
                <span className="small">{row.teacher_name ?? "—"} ← {row.student_name ?? "—"}</span>
                <span className="xs muted">{fmtDate(row.sent_at)} · {row.channel === "whatsapp" ? "واتساب" : row.channel === "in_app" ? "إشعار في التطبيق" : row.channel}</span>
              </span>
              <span className="xs muted" style={{ maxWidth: 380, textAlign: "left" }}>
                {row.status === "sent" ? "خرجت" : row.error ? String(row.error).slice(0, 90) : row.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad">
        <span className="strong">آخر قرارات الخدمة</span>
        <div className="stack gap-6" style={{ marginTop: 8 }}>
          {events.length === 0 ? <p className="small muted">مفيش قرارات لسه.</p> : events.map((e: any) => (
            <div key={e.id} className="row between wrap gap-8" style={{ fontSize: 13 }}>
              <span className="small">{e.teacher_name ?? "—"} · {EVENT_LABELS[String(e.kind)] ?? e.kind}{e.level_key ? ` — ${levelName(e.level_key)}` : ""}</span>
              <span className="xs muted">{fmtDate(e.created_at)}{e.note ? ` · ${e.note}` : ""}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
