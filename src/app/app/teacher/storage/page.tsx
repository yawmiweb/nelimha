import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { ar } from "@/lib/format";
import { requestServiceAction, requestStorageAction } from "./actions";
import { levelsForSale, teacherService } from "@/lib/wa-service";

type Pkg = {
  id: string; name_ar: string; price_cents: number; storage_gb: number; months: number;
  whatsapp_messages: number; units_included: number; validity_days: number;
  plan_kind: string; feature_key: string | null;
};

function daysOf(p: Pkg) {
  const months = Number(p.months ?? 0);
  if (months > 0) return months * 30;
  return Number(p.validity_days ?? 0);
}

function Card({ p, rows, period }: { p: Pkg; rows: { label: string; value: string; off?: boolean }[]; period: string }) {
  return (
    <section className="planx">
      <div className="planx-badge-slot" />
      <h3 className="planx-name">{p.name_ar}</h3>
      <div className="planx-price">
        {Number(p.price_cents) > 0 ? <Price cents={p.price_cents} className="planx-amount" /> : null}
        {Number(p.price_cents) > 0 ? <i>{period}</i> : <i className="is-missing">السعر لسه متحدد</i>}
      </div>
      <form action={requestStorageAction}>
        <input type="hidden" name="planId" value={p.id} />
        <SubmitButton className="btn btn-primary btn-block">اطلب</SubmitButton>
      </form>
      <div className="planx-list-title">اللي فيها</div>
      <div className="planx-rows">
        {rows.map((r) => (
          <div className="planx-row" key={r.label}>
            <span className="planx-lbl">{r.label}</span>
            <span className={r.off ? "planx-v is-off" : "planx-v"}>{r.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function TeacherStoragePage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/storage", ["teacher"]);
  const storage = all<Pkg>(
    `SELECT id, name_ar, price_cents, storage_gb, months, whatsapp_messages, units_included, validity_days, plan_kind, feature_key
       FROM plans WHERE plan_kind = 'storage' AND is_active = 1 ORDER BY position, price_cents`
  );
  // خدمة الرسايل بقت مستويات، مش باقات عدد رسايل — الباقات القديمة اتشالت من الصفحة.
  const levels = levelsForSale();
  const mine = teacherService(user.id);
  const myActive = mine && mine.status === "active" ? mine : null;

  return (
    <div className="page">
      <PageHead title="المساحة والرسائل" sub="مساحة إضافية وخدمة رسايل — الطلب بيتراجع من إدارة المنصة قبل التفعيل." />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">طلبك اتبعت، وهيظهر هنا أول ما الإدارة تعتمده.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="warn">{sp.error}</Alert></div> : null}
      <div className="planx-banner">كل طلب بيتراجع من إدارة المنصة وبيتفعّل خلال 24 ساعة بعد الموافقة. مساحة التخزين بتتضاف على حسابك الحالي، وخدمة الرسايل شغالة طول مدة الاشتراك.</div>

      <div className="planx-sec"><h2>مساحة التخزين</h2></div>
      <p className="planx-sub">مساحة إضافية على حسابك الحالي، تختار الباقة اللي تناسبك.</p>
      <div className="planx-grid is-two">
        {storage.map((p) => (
          <Card
            key={p.id}
            p={p}
            period="مرة واحدة"
            rows={[
              { label: "المساحة الإضافية", value: `${ar(Number(p.storage_gb))} جيجا` },
              { label: "المدة", value: `${ar(daysOf(p))} يومًا` },
            ]}
          />
        ))}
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
