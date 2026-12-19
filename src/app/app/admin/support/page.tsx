import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { listFaqs, supportText, SUPPORT_TEXT_KEYS } from "@/lib/support-content";
import { ar, countN } from "@/lib/format";
import { deleteFaqAction, saveFaqAction, saveSupportTextAction } from "./actions";

/**
 * نصوص الدعم: رسالة الترحيب المثبتة، الرد التلقائي، والأسئلة الشائعة.
 * كلها من الداتابيز، وبتظهر للطالب في صفحة الدعم على طول.
 */
export default async function AdminSupportSettings({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireAdminArea("/app/admin/support", ["admin"]);
  const faqs = listFaqs();
  return (
    <div className="page stack gap-14">
      <PageHead title="نصوص الدعم" sub="الرسالة المثبتة، الرد التلقائي، والأسئلة الشائعة اللي الطالب بيشوفها قبل ما يكتب." />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      {(Object.keys(SUPPORT_TEXT_KEYS) as (keyof typeof SUPPORT_TEXT_KEYS)[]).map((key) => (
        <section key={key} className="card card-pad stack gap-10">
          <h3 className="strong" style={{ margin: 0 }}>{SUPPORT_TEXT_KEYS[key]}</h3>
          <form action={saveSupportTextAction} className="stack gap-8">
            <input type="hidden" name="key" value={key} />
            <textarea className="textarea" name="value" rows={3} defaultValue={supportText(key)} />
            <div className="row"><SubmitButton className="btn btn-primary btn-sm">حفظ النص</SubmitButton></div>
          </form>
        </section>
      ))}

      <section className="card card-pad stack gap-12">
        <div className="row between wrap gap-8">
          <h3 className="strong" style={{ margin: 0 }}>الأسئلة الشائعة</h3>
          <span className="xs muted">{countN(faqs.length, "question")}</span>
        </div>
        {faqs.length === 0 ? <p className="small muted">مفيش أسئلة لسه. ضيف أول سؤال من الفورم تحت.</p> : null}
        {faqs.map((f) => (
          <details key={f.id} className="soft-panel" style={{ padding: 12 }}>
            <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
              <span className="strong" style={{ flex: 1, minWidth: 0 }}>{f.question}</span>
              {f.is_active ? null : <span className="badge badge-warn">مخفي</span>}
              <span className="xs muted" style={{ whiteSpace: "nowrap" }}>ترتيب {ar(f.sort)}</span>
            </summary>
            <form action={saveFaqAction} className="stack gap-8" style={{ marginTop: 10 }}>
              <input type="hidden" name="faqId" value={f.id} />
              <label className="field"><span className="label">السؤال</span>
                <input className="input" name="question" defaultValue={f.question} /></label>
              <label className="field"><span className="label">الرد</span>
                <textarea className="textarea" name="answer" rows={3} defaultValue={f.answer} /></label>
              <div className="row gap-8 wrap">
                <label className="field" style={{ maxWidth: 120 }}><span className="label">الترتيب</span>
                  <input className="input" name="sort" defaultValue={String(f.sort)} inputMode="numeric" dir="ltr" /></label>
                <label className="row gap-6 xs" style={{ alignSelf: "end" }}>
                  <input type="checkbox" name="is_active" value="1" defaultChecked={Boolean(f.is_active)} /> ظاهر للطلاب
                </label>
                <div className="row gap-8" style={{ alignSelf: "end" }}>
                  <SubmitButton className="btn btn-primary btn-sm">حفظ</SubmitButton>
                </div>
              </div>
            </form>
            <form action={deleteFaqAction} style={{ marginTop: 8 }}>
              <input type="hidden" name="faqId" value={f.id} />
              <SubmitButton className="btn btn-ghost btn-sm">احذف السؤال</SubmitButton>
            </form>
          </details>
        ))}

        <form action={saveFaqAction} className="stack gap-8" style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
          <span className="strong">سؤال جديد</span>
          <label className="field"><span className="label">السؤال</span>
            <input className="input" name="question" placeholder="مثال: إزاي أستعيد كلمة السر؟" /></label>
          <label className="field"><span className="label">الرد</span>
            <textarea className="textarea" name="answer" rows={3} placeholder="الرد اللي الطالب هيقراه" /></label>
          <div className="row gap-8 wrap">
            <label className="field" style={{ maxWidth: 120 }}><span className="label">الترتيب</span>
              <input className="input" name="sort" defaultValue={String(faqs.length)} inputMode="numeric" dir="ltr" /></label>
            <label className="row gap-6 xs" style={{ alignSelf: "end" }}>
              <input type="checkbox" name="is_active" value="1" defaultChecked /> ظاهر للطلاب
            </label>
            <div className="row" style={{ alignSelf: "end" }}>
              <SubmitButton className="btn btn-primary btn-sm">أضف السؤال</SubmitButton>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
