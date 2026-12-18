import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { ar } from "@/lib/format";
import { requestStorageAction } from "./actions";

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
  await requireRoles(["teacher"], "/app/teacher/storage");
  const storage = all<Pkg>(
    `SELECT id, name_ar, price_cents, storage_gb, months, whatsapp_messages, units_included, validity_days, plan_kind, feature_key
       FROM plans WHERE plan_kind = 'storage' AND is_active = 1 ORDER BY position, price_cents`
  );
  const messages = all<Pkg>(
    `SELECT id, name_ar, price_cents, storage_gb, months, whatsapp_messages, units_included, validity_days, plan_kind, feature_key
       FROM plans WHERE plan_kind = 'feature' AND feature_key = 'whatsapp' AND is_active = 1 ORDER BY price_cents`
  );

  return (
    <div className="page">
      <PageHead title="المساحة والرسائل" sub="طلب تُضيفه إدارة المنصة على حسابك. مش اشتراك ومش جزء من أي خطة." />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">طلبك اتبعت، وهيظهر هنا أول ما الإدارة تعتمده.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="warn">{sp.error}</Alert></div> : null}
      <div className="planx-banner">الطلب بيتراجع من إدارة المنصة، وبيتفعّل خلال 24 ساعة بعد الموافقة. المساحة والرسائل بتتضاف على حسابك الحالي، وبتنتهي بعد المدة المكتوبة.</div>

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
              { label: "رسايل واتساب", value: Number(p.whatsapp_messages) > 0 ? `${ar(Number(p.whatsapp_messages))} رسالة` : "لا يوجد", off: Number(p.whatsapp_messages) <= 0 },
            ]}
          />
        ))}
      </div>

      <div className="planx-sec"><h2>الرسائل</h2></div>
      <p className="planx-sub">رسايل خدمة على واتساب للطلاب وأولياء الأمور، وتُخصم من رصيدك عند الإرسال.</p>
      <div className="planx-grid is-two">
        {messages.map((p) => (
          <Card
            key={p.id}
            p={p}
            period="مرة واحدة"
            rows={[
              { label: "رسايل واتساب", value: `${ar(Number(p.units_included || p.whatsapp_messages))} رسالة` },
              { label: "المدة", value: `${ar(daysOf(p))} يومًا` },
              { label: "طريقة الخصم", value: "عند الإرسال" },
            ]}
          />
        ))}
      </div>
    </div>
  );
}
