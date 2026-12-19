import { ar, countN, countPhrase } from "@/lib/format";
import { SubmitButton } from "@/components/SubmitButton";
import { queueSentAction, queueInAppAction } from "@/app/app/whatsapp/actions";
import type { QueueItem } from "@/lib/wa-sender";

/**
 * قائمة الإرسال: الرسائل المستحقة النهاردة من أتمتة المدرس.
 * كانت جوه استوديو الواتساب (تبويب القوالب/السجل) بس، فالمدرس اللي واقف على
 * تبويب «إرسال» مكانش بيشوفها. بقت كارت مستقل بيتحط في تبويب الإرسال.
 */
export function WaQueueCard({ queue, info }: {
  queue: QueueItem[];
  info: { total: number; whatsapp: number; inapp: number; quiet: boolean };
}) {
  return (
    <section className="card" data-sec="queue">
      <div className="card-head">
        <h2>قائمة الإرسال</h2>
        <span className="xs muted">
          {countPhrase(info.total, "message")} جاهزة · {ar(info.whatsapp)} على واتساب · {countN(info.inapp, "notice")} جوه التطبيق
        </span>
      </div>
      <div className="card-body">
        <p className="small muted">
          دي الرسائل اللي مستحقة النهاردة من أتمتتك. اللي عنده واتساب بياخدها بضغطة منك، واللي مش موافق
          على واتساب أو الرسائل موقوفة بياخدها إشعار جوه التطبيق بدل ما تضيع.
          {info.quiet ? " دلوقتي وقت هادي (9 مساءً لـ 8 صباحًا)، فالرسائل بتتجهز وتستنى الصبح." : ""}
        </p>
        <div className="wa-list">
          {queue.length === 0 ? <p className="small muted">مفيش رسائل مستحقة دلوقتي.</p> : null}
          {queue.map((q) => (
            <div key={q.key} className={`wa-row ${q.paced ? "is-paused" : ""}`}>
              <span className="wa-row-text">
                <span className="strong small">{q.studentName} · {q.templateTitle}</span>
                <span className="xs muted">{q.body.slice(0, 90)}</span>
                <span className="xs muted">
                  {q.channel === "whatsapp" ? "واتساب" : `إشعار جوه التطبيق${q.reason ? `، ${q.reason}` : ""}`}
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
  );
}
