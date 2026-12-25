import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { ar, countN, fmtDate, pct as pctText } from "@/lib/format";
import { requestServiceAction } from "./actions";
import { levelsForSale, teacherService } from "@/lib/wa-service";
import { currentStorage, freeAllowance, gbText, payDetails, remainingPercent, storagePercent, usedBytes } from "@/lib/storage";

export default async function TeacherStoragePage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/storage", ["teacher"]);
  // خدمة الرسايل بقت مستويات، مش باقات عدد رسايل، الباقات القديمة اتشالت من الصفحة.
  const levels = levelsForSale();
  const mine = teacherService(user.id);
  const storageNow = currentStorage(user.id);
  const used = usedBytes(user.id);
  const freeBytes = freeAllowance().gb * 1024 * 1024 * 1024;
  const quota = Number(storageNow?.quota_bytes ?? 0) || freeBytes;
  const leftBytes = Math.max(0, quota - used);
  const pct = storagePercent(quota, used);
  const left = remainingPercent(quota, used);
  const daysLeft = storageNow?.ends_at ? Math.ceil((new Date(storageNow.ends_at).getTime() - Date.now()) / 864e5) : null;
  const pay = payDetails();
  const myActive = mine && mine.status === "active" ? mine : null;

  return (
    <div className="page">
      <PageHead title="المساحة والرسائل" sub="مساحة إضافية وخدمة رسايل، الطلب بيتراجع من إدارة المنصة قبل التفعيل." />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">طلبك اتبعت، وهيظهر هنا أول ما الإدارة تعتمده.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="warn">{sp.error}</Alert></div> : null}
      <div className="planx-banner">كل طلب بيتراجع من إدارة المنصة وبيتفعّل خلال 24 ساعة بعد الموافقة. مساحة التخزين بتتضاف على حسابك الحالي، وخدمة الرسايل شغالة طول مدة الاشتراك.</div>

      {pct >= 80 ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">
            {pct >= 95
              ? `مساحتك على وشك تخلص (${pctText(pct)}). كلم الدعم عشان تزوّد المساحة قبل ما الرفع يقف.`
              : `مساحتك قربت تخلص (${pctText(pct)}). تقدر تكلم الدعم في أي وقت تزوّد المساحة.`}
          </Alert>
        </div>
      ) : null}
      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="row between wrap gap-8">
          <span className="strong">مساحتك</span>
          <span className={storageNow ? "badge badge-brand" : "badge"}>{storageNow ? "اشتراك نشط" : "مفيش اشتراك"}</span>
        </div>
        <div className="stor-meter" aria-hidden="true"><span style={{ width: `${used > 0 ? Math.max(pct, 2) : 0}%` }} /></div>
        <div className="row between wrap gap-8" style={{ marginTop: 8 }}>
          <span className="small">مستخدم <strong>{gbText(used)}</strong> من <strong>{gbText(quota)}</strong></span>
          <span className="xs muted">{left === null ? "فاضل أقل من واحد بالمئة" : `فاضل ${pctText(left)}`}</span>
        </div>
        <p className="xs muted" style={{ marginTop: 6, marginBottom: 0 }}>
          {storageNow
            ? (daysLeft !== null && daysLeft > 0
              ? <>اشتراكك <strong>{storageNow.plan_name ?? "مساحة إضافية"}</strong> بينتهي في {fmtDate(storageNow.ends_at)}، فاضل {countN(daysLeft, "day")}.</>
              : <>اشتراكك <strong>{storageNow.plan_name ?? "مساحة إضافية"}</strong> كان بينتهي في {fmtDate(storageNow.ends_at)}، وخلص. كلم الدعم لو عايز تجدد.</>)
            : (freeBytes > 0
              ? <>مفيش اشتراك مساحة على حسابك. عندك {gbText(freeBytes)} مساحة مجانية، ولو خلصت كلم الدعم ونزوّدها لك.</>
              : <>مفيش اشتراك مساحة على حسابك، والرفع مقفول لحد ما تزوّد المساحة مع الدعم.</>)}
        </p>
      </div>

      <div className="planx-sec"><h2>مساحة التخزين</h2></div>
      <p className="planx-sub">
        المساحة المجانية كافية للبداية، ومفيش باقات مساحة للبيع دلوقتي. لو محتاج مساحة أكبر، ابعت تذكرة دعم وقولنا محتاج كام، وهنظبطها معاك.
      </p>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <span className="strong">إزاي تدفع</span>
        {pay.length ? (
          <div className="stack gap-6" style={{ marginTop: 10 }}>
            {pay.map((d) => (
              <div key={d.key} className="row between wrap gap-8 soft-panel" style={{ padding: "8px 12px" }}>
                <span className="small strong">{d.label}</span>
                <span className="small" dir={d.key === "pay_note" ? undefined : "ltr"}>{d.value}</span>
              </div>
            ))}
            <p className="xs muted" style={{ margin: 0 }}>بعد التحويل ابعت صورة التحويل في تذكرة دعم، والطلب بيتفعّل بعد ما الإدارة تراجعه.</p>
          </div>
        ) : (
          <p className="small muted" style={{ marginTop: 8 }}>بيانات التحصيل لسه مش متظبطة من الإدارة. ابعت تذكرة دعم وهنبلّغك بطريقة الدفع.</p>
        )}
      </div>

      <div className="planx-sec"><h2>خدمة رسايل واتساب</h2></div>
      <p className="planx-sub">اشتراك على الخدمة نفسها، مش على عدد رسايل. رسوم الرسايل اللي بتتبعت بتتحسب على حسابك انت عند ميتا.</p>
      <div className="planx-grid">
        {levels.map((l) => {
          const isMine = myActive?.level === l.key;
          return (
            <section className={isMine ? "planx is-current" : "planx"} key={l.key}>
              <div className="planx-badge-slot">{isMine ? <span className="planx-badge">مستواك الحالي</span> : null}</div>
              <h3 className="planx-name">{l.name_ar}</h3>
              <p className="planx-desc">{l.tagline}</p>
              <div className="planx-price">
                {l.price_cents > 0 ? <Price cents={l.price_cents} className="planx-amount" /> : null}
                {l.price_cents > 0 ? <i>{l.months === 1 ? "شهريًا" : `كل ${ar(l.months)} شهور`}</i> : <i className="is-missing">السعر لسه متحدد</i>}
              </div>
              {isMine ? (
                <div className="planx-default">مستواك الحالي{myActive?.days_left !== null && myActive?.days_left !== undefined ? ` · فاضل ${ar(myActive.days_left)} يوم` : ""}</div>
              ) : !l.is_active ? (
                <div className="planx-default is-wait">مش متاح دلوقتي</div>
              ) : (
                <form action={requestServiceAction}>
                  <input type="hidden" name="levelKey" value={l.key} />
                  <SubmitButton className="btn btn-primary btn-block">{mine ? "اطلب الترقية" : "اطلب المستوى"}</SubmitButton>
                </form>
              )}
              <div className="planx-list-title">اللي فيه</div>
              <ul className="planx-feats">
                {l.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
