import { PageHead, SectionCard, Alert } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { getPointsSettings, periodStart } from "@/lib/points-settings";
import { fmtDate } from "@/lib/format";
import { savePointsAction } from "./actions";

export const metadata = { title: "إعدادات لوحة الشرف والنقاط | نِلِمّها" };
export const dynamic = "force-dynamic";

const P = "/app/admin/settings/points";

export default async function PointsSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireAdminArea(P, ["admin"]);
  const sp = await searchParams;
  const s = getPointsSettings();

  return (
    <div className="page stack gap-16">
      <PageHead title="إعدادات لوحة الشرف والنقاط" sub="بتتحكم في اللي الطالب بيشوفه في صفحة النقاط والأوائل" />
      {sp.saved ? <Alert tone="success">تم الحفظ — التغيير بيظهر للطلاب على طول.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <SectionCard title="إعدادات لوحة الشرف">
        <form action={savePointsAction} className="stack gap-12">
          <label className="pref-row">
            <span className="stack gap-2">
              <span className="small strong">لوحة الأوائل شغالة</span>
              <span className="xs muted">لو قفلتها، الترتيب بيختفي من صفحة الطالب وبيتبدل برسالة إنها مقفولة. نقاط الطالب نفسه بتفضل تتسجل.</span>
            </span>
            <input className="switch" type="checkbox" name="enabled" defaultChecked={s.enabled} />
          </label>

          <label className="field">
            <span className="label">مين يظهر في اللوحة</span>
            <select className="input" name="display" defaultValue={s.display}>
              <option value="full">الاسم بالكامل</option>
              <option value="masked">اسم مختصر (الاسم الأول + أول حرف)</option>
              <option value="hidden">من غير أسماء — ترتيب ونقاط بس</option>
            </select>
            <span className="hint">الطالب اللي بيقفل «نقاطي تظهر للزمايل» من إعداداته بيختفي من اللوحة تلقائيًا.</span>
          </label>

          <label className="field">
            <span className="label">مدة الدورة</span>
            <select className="input" name="period" defaultValue={s.period}>
              <option value="week">أسبوعي (من السبت)</option>
              <option value="month">شهري (من أول الشهر)</option>
              <option value="term">الترم (آخر 180 يوم)</option>
            </select>
            <span className="hint">الترتيب بيتحسب على نقاط الدورة الحالية بس. بداية الدورة الحالية: {fmtDate(periodStart(s.period))}</span>
          </label>

          <label className="field">
            <span className="label">معامل النقاط</span>
            <input className="input" type="number" name="rate" step="0.1" min="0.1" max="10" defaultValue={s.rate} />
            <span className="hint">بيتطبّق على كل نقطة بتتمنح بعد الحفظ (1 = زي ما هي، 1.5 = مرة ونص، 0.5 = نص). الحركات القديمة مش بتتغيّر.</span>
          </label>

          <div><SubmitButton className="btn btn-primary">حفظ إعدادات النقاط</SubmitButton></div>
        </form>
      </SectionCard>
    </div>
  );
}
