import { Alert, PageHead, SectionCard } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { fixMissingKeysAction } from "./actions";
import { questionsWithoutKey } from "./list";
import { MISSING_KEYS_MARK, MISSING_KEYS_PATH as P } from "./const";

export const metadata = { title: "الأسئلة من غير مفتاح | نِلِمّها" };
export const dynamic = "force-dynamic";

export default async function MissingKeysOneOff({ searchParams }: { searchParams: Promise<{ done?: string; already?: string; none?: string }> }) {
  await requireRoles(["admin"], P);
  const sp = await searchParams;
  const mark = get<any>(`SELECT value FROM app_settings WHERE key = ?`, MISSING_KEYS_MARK);
  const rows = questionsWithoutKey();

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead title="الأسئلة من غير مفتاح" sub="إجراء مؤقت — بيتشغّل مرة واحدة وبيتشال من الكود بعدها." />
      {sp.done ? <div style={{ marginBottom: 14 }}><Alert tone="success">اتظبط مفتاح {sp.done} سؤال.</Alert></div> : null}
      {sp.already ? <div style={{ marginBottom: 14 }}><Alert tone="warn">الإجراء اتشغّل قبل كده — مفيش أي كتابة جديدة.</Alert></div> : null}
      {sp.none ? <div style={{ marginBottom: 14 }}><Alert tone="info">مفيش أسئلة ناقصة مفتاح.</Alert></div> : null}

      <SectionCard title="اللي هيتعمل">
        <p className="small" style={{ marginTop: 0 }}>
          كل سؤال ليه صورة صفحة ومفيش له إجابة صح مسجلة هيتحدد له المفتاح «أ»، لأن الصورة اتولّدت والاختيار الصح
          فيها في مكان «أ» بالظبط. الأسئلة اللي محتاجة تصحيح يدوي مش بتتلمس.
        </p>
        <div className="small" style={{ marginBottom: 10 }}>
          عدد الأسئلة الناقصة: {rows.length}
          {mark?.value ? ` · اتشغّل ${fmtDateTime(String(mark.value).split("|")[1] ?? "")}` : ""}
        </div>
        <div className="stack gap-8">
          {rows.map((r) => (
            <div key={r.id} className="small">{r.title} · سؤال {r.position}</div>
          ))}
        </div>
        {mark ? <div style={{ marginTop: 12 }}><Alert tone="info">خلص قبل كده — الزرار مش هيعمل حاجة.</Alert></div> : rows.length ? (
          <form action={fixMissingKeysAction} style={{ marginTop: 12 }}>
            <SubmitButton className="btn btn-primary">ظبّط المفاتيح مرة واحدة</SubmitButton>
          </form>
        ) : null}
      </SectionCard>
    </div>
  );
}
