import { Alert, PageHead, SectionCard } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { rebuildExamPagesAction } from "./actions";
import { EXAM_PAGES_MARK, EXAM_PAGES_PATH as P } from "./const";
import { LETTERS, plan } from "./plan";

export const metadata = { title: "صور صفحات الأسئلة | نِلِمّها" };
export const dynamic = "force-dynamic";

export default async function ExamPagesOneOff({ searchParams }: { searchParams: Promise<{ done?: string; already?: string; none?: string }> }) {
  await requireRoles(["admin"], P);
  const sp = await searchParams;
  const mark = get<any>(`SELECT value FROM app_settings WHERE key = ?`, EXAM_PAGES_MARK);
  const items = plan();
  const missing = items.filter((i) => !i.hasBytes);

  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <PageHead title="صور صفحات الأسئلة" sub="إجراء مؤقت — بيتشغّل مرة واحدة وبيتشال من الكود بعدها." />
      {sp.done ? <div style={{ marginBottom: 14 }}><Alert tone="success">اتولّدت {sp.done} صفحة سؤال واتخزنت جوه قاعدة البيانات، فهتفضل بعد أي إعادة نشر.</Alert></div> : null}
      {sp.already ? <div style={{ marginBottom: 14 }}><Alert tone="warn">الإجراء اتشغّل قبل كده — مفيش أي كتابة جديدة.</Alert></div> : null}
      {sp.none ? <div style={{ marginBottom: 14 }}><Alert tone="info">كل الصور موجودة — مفيش حاجة محتاجة توليد.</Alert></div> : null}

      <SectionCard title="حالة صفحات الأسئلة">
        <div className="small" style={{ marginBottom: 10 }}>
          إجمالي {items.length} صفحة · ناقصة {missing.length}
          {mark?.value ? ` · اتشغّل ${fmtDateTime(String(mark.value).split("|")[1] ?? "")}` : ""}
        </div>
        <div className="stack gap-10">
          {items.map((it) => (
            <div key={it.assetId} className="card" style={{ padding: 12 }}>
              <div className="small" style={{ fontWeight: 700 }}>
                {it.assessment} · سؤال {it.position} · {it.hasBytes ? "الصورة موجودة" : "الصورة ناقصة — هتتولّد"}
              </div>
              <div className="xs muted" style={{ marginTop: 4 }}>{it.stem}</div>
              <div className="xs" style={{ marginTop: 6 }}>
                {it.choices.map((c, i) => `${LETTERS[i]}) ${c}`).join("   ·   ")}
              </div>
            </div>
          ))}
        </div>
        {mark ? <div style={{ marginTop: 12 }}><Alert tone="info">خلص قبل كده — الزرار مش هيعمل حاجة.</Alert></div> : missing.length ? (
          <form action={rebuildExamPagesAction} style={{ marginTop: 12 }}>
            <SubmitButton className="btn btn-primary">ولّد الصور الناقصة مرة واحدة</SubmitButton>
          </form>
        ) : null}
      </SectionCard>
    </div>
  );
}
