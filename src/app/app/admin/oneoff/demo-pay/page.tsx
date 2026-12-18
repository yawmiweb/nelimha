import { Alert, PageHead, SectionCard } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { get } from "@/lib/db";
import { ar, fmtDateTime, money } from "@/lib/format";
import { createDemoPayerAction } from "./actions";
import { DEMO_PAYER_MARK, DEMO_PAYER_PHONE } from "./const";

export const metadata = { title: "طالب تجريبي للدفع | نِلِمّها" };
export const dynamic = "force-dynamic";
const P = "/app/admin/oneoff/demo-pay";

export default async function DemoPayerOneOff({ searchParams }: { searchParams: Promise<{ done?: string; already?: string; exists?: string; uid?: string }> }) {
  await requireRoles(["admin"], P);
  const sp = await searchParams;
  const mark = get<any>(`SELECT value, key FROM app_settings WHERE key = ?`, DEMO_PAYER_MARK);
  const student = get<any>(`SELECT id, full_name, phone FROM users WHERE phone = ?`, DEMO_PAYER_PHONE);
  const wallet = student ? get<any>(`SELECT balance_cents FROM wallets WHERE user_id = ?`, student.id) : null;
  const enrolled = student ? Number(get<any>(`SELECT COUNT(*) c FROM enrollments WHERE student_user_id = ? AND status='active'`, student.id)?.c ?? 0) : 0;

  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <PageHead title="طالب تجريبي للدفع" sub="إجراء مؤقت — بيتشغّل مرة واحدة وبيتشال من الكود بعدها." />
      {sp.done ? <div style={{ marginBottom: 14 }}><Alert tone="success">اتعمل الطالب التجريبي. الرقم {DEMO_PAYER_PHONE} وكلمة المرور زي باقي الحسابات التجريبية.</Alert></div> : null}
      {sp.already ? <div style={{ marginBottom: 14 }}><Alert tone="warn">الإجراء اتشغّل قبل كده — مفيش أي كتابة جديدة.</Alert></div> : null}
      {sp.exists ? <div style={{ marginBottom: 14 }}><Alert tone="warn">الرقم {DEMO_PAYER_PHONE} مستخدم بالفعل — مفيش أي كتابة.</Alert></div> : null}

      <SectionCard title="اللي هيتعمل">
        <ul className="small" style={{ paddingInlineStart: 18, lineHeight: 2 }}>
          <li>حساب طالب جديد برقم {DEMO_PAYER_PHONE} واسم «طالب تجريبي للدفع».</li>
          <li>محفظة برصيد {money(50000)} — من غير أي اشتراك في أي كورس.</li>
          <li>علامة في إعدادات التطبيق اسمها <span className="mono">{DEMO_PAYER_MARK}</span> تمنع أي تشغيل تاني.</li>
        </ul>
        {student ? (
          <div className="small" style={{ marginTop: 10 }}>
            موجود بالفعل: {student.full_name} · {student.phone} · رصيد {money(Number(wallet?.balance_cents ?? 0))} · اشتراكات {ar(enrolled)}
            {mark?.value ? ` · اتشغّل ${fmtDateTime(String(mark.value).split("|")[1] ?? "")}` : ""}
          </div>
        ) : null}
        {mark ? <div style={{ marginTop: 12 }}><Alert tone="info">خلص قبل كده — الزرار مش هيعمل حاجة.</Alert></div> : (
          <form action={createDemoPayerAction} style={{ marginTop: 12 }}>
            <SubmitButton className="btn btn-primary">شغّل الإجراء مرة واحدة</SubmitButton>
          </form>
        )}
      </SectionCard>
    </div>
  );
}
