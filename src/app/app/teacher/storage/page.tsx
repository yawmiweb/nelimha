import { Alert, PageHead } from "@/components/ui";
import { requireTeacherArea } from "@/lib/access";
import { countN, fmtDate, pct as pctText } from "@/lib/format";
import { currentStorage, freeAllowance, gbText, remainingPercent, storagePercent, usedBytes } from "@/lib/storage";

export default async function TeacherStoragePage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/storage", ["teacher"]);
  const storageNow = currentStorage(user.id);
  const used = usedBytes(user.id);
  const freeBytes = freeAllowance().gb * 1024 * 1024 * 1024;
  const quota = Number(storageNow?.quota_bytes ?? 0) || freeBytes;
  const leftBytes = Math.max(0, quota - used);
  const pct = storagePercent(quota, used);
  const left = remainingPercent(quota, used);
  const daysLeft = storageNow?.ends_at ? Math.ceil((new Date(storageNow.ends_at).getTime() - Date.now()) / 864e5) : null;

  return (
    <div className="page">
      <PageHead title="المساحة" sub="مساحتك على المنصة، والتنبيهات قبل ما تخلص." />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">طلبك اتبعت، وهيظهر هنا أول ما الإدارة تعتمده.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="warn">{sp.error}</Alert></div> : null}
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

    </div>
  );
}
