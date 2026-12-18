import { Alert, PageHead, SectionCard } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { rebuildPagesAction } from "./actions";
import { EXAM_FIX_MARK, EXAM_FIX_PATH as P } from "./const";
import { fixItems } from "./plan";

export const metadata = { title: "إصلاح صفحات الأسئلة | نِلِمّها" };
export const dynamic = "force-dynamic";

export default async function ExamFixOneOff({ searchParams }: { searchParams: Promise<{ done?: string; already?: string; none?: string }> }) {
  await requireRoles(["admin"], P);
  const sp = await searchParams;
  const mark = get<any>(`SELECT value FROM app_settings WHERE key = ?`, EXAM_FIX_MARK);
  const items = fixItems();

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead title="إصلاح صفحات الأسئلة" sub="إجراء مؤقت — بيتشغّل مرة واحدة وبيتشال من الكود بعدها." />
      {sp.done ? <div style={{ marginBottom: 14 }}><Alert tone="success">اتصلّحت {sp.done} صفحة سؤال.</Alert></div> : null}
      {sp.already ? <div style={{ marginBottom: 14 }}><Alert tone="warn">الإجراء اتشغّل قبل كده — مفيش أي كتابة جديدة.</Alert></div> : null}
      {sp.none ? <div style={{ marginBottom: 14 }}><Alert tone="info">مفيش صفحات محتاجة إصلاح.</Alert></div> : null}
      <SectionCard title="اللي هيتعمل">
        <p className="small" style={{ marginTop: 0 }}>
          إعادة رسم صفحات الأسئلة اللي ولّدناها بإحداثيات صح (كانت بتتقص من اليمين)، وكل الاختيارات بقت أرقام موجبة
          عشان اتجاه النص مايلخبطش العرض. المحتوى والمفاتيح زي ما هي.
        </p>
        <div className="small" style={{ marginBottom: 10 }}>
          عدد الصفحات: {items.length}
          {mark?.value ? ` · اتشغّل ${fmtDateTime(String(mark.value).split("|")[1] ?? "")}` : ""}
        </div>
        {mark ? <div style={{ marginTop: 12 }}><Alert tone="info">خلص قبل كده — الزرار مش هيعمل حاجة.</Alert></div> : items.length ? (
          <form action={rebuildPagesAction} style={{ marginTop: 12 }}>
            <SubmitButton className="btn btn-primary">صلّح الصفحات مرة واحدة</SubmitButton>
          </form>
        ) : null}
      </SectionCard>
    </div>
  );
}
