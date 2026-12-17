import { PageHead, SectionCard, Alert } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ar } from "@/lib/format";
import { resetUnlockGatesAction } from "./actions";

export const metadata = { title: "تعديل بيانات لمرة واحدة | نِلِمّها" };
export const dynamic = "force-dynamic";

const P = "/app/admin/oneoff";

export default async function OneOff({ searchParams }: { searchParams: Promise<{ done?: string; changed?: string; total?: string; gates?: string; assess?: string; media?: string }> }) {
  await requireRoles(["admin"], P);
  const sp = await searchParams;

  const total = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes`)?.c ?? 0);
  const gating = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes WHERE unlocks_next = 1`)?.c ?? 0);
  const assess = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes WHERE unlocks_next = 1 AND type IN ('homework','exam')`)?.c ?? 0);
  const media = gating - assess;
  const lastBackup = get<any>(`SELECT key, value FROM app_settings WHERE key LIKE 'backup_unlock_gates_%' ORDER BY key DESC LIMIT 1`);

  return (
    <div className="page">
      <PageHead title="تعديل بيانات لمرة واحدة" sub="صفحة مؤقتة — بتتشال بعد ما تتأكد من النتيجة." />

      {sp.done ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">
            اتغيّر {ar(Number(sp.changed ?? 0))} صف. قبل التعديل: {ar(Number(sp.gates ?? 0))} مفعّل ({ar(Number(sp.assess ?? 0))} واجب/امتحان، {ar(Number(sp.media ?? 0))} فيديو/ملف) من إجمالي {ar(Number(sp.total ?? 0))} عقدة. والنسخة الاحتياطية اتحفظت في إعدادات التطبيق.
          </Alert>
        </div>
      ) : null}

      <SectionCard title="بوابات القفل على التقييمات القديمة">
        <div className="stack gap-10">
          <div className="row between"><span className="small muted">إجمالي العُقد في المحاضرات</span><strong>{ar(total)}</strong></div>
          <div className="row between"><span className="small muted">عُقد مفعّل عليها القفل دلوقتي</span><strong>{ar(gating)}</strong></div>
          <div className="row between"><span className="small muted">منها واجب/امتحان (اللي القاعدة بتخصها)</span><strong>{ar(assess)}</strong></div>
          <div className="row between"><span className="small muted">منها فيديو/ملف/قسم (المفروض متقفلش)</span><strong>{ar(media)}</strong></div>
          <p className="small muted">
            الضغطة دي بتقفل القفل عن كل العُقد (unlocks_next = 0)، وبتنسخ القيم القديمة في إعدادات التطبيق قبل أي تعديل.
            مفيش أي كتابة بتحصل وانت بتفتح الصفحة — الكتابة بضغطتك بس.
          </p>
          {lastBackup ? <p className="xs muted">آخر نسخة محفوظة: {lastBackup.key}</p> : null}
          <form action={resetUnlockGatesAction}>
            <SubmitButton className="btn btn-primary" confirm="متأكد؟ هيتم قفل البوابات على كل العُقد بعد حفظ نسخة من القيم القديمة.">
              اقفل بوابات التقييمات القديمة (مع نسخة احتياطية)
            </SubmitButton>
          </form>
        </div>
      </SectionCard>
    </div>
  );
}
