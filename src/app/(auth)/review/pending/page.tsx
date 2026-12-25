import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionLookup } from "@/lib/auth";
import { reviewState } from "@/lib/review";
import { logoutAction, resubmitVerificationAction } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { kashida, justify } from "@/lib/kashida";
import { readAuthFlash } from "@/lib/auth-flash";
import { DocumentDropzone } from "@/components/DocumentDropzone";
import { get } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "طلبك قيد المراجعة | نِلِمّها" };



export default async function ReviewPendingPage({ searchParams }: { searchParams?: Promise<{ saved?: string; error?: string }> }) {
  const sp = (await searchParams) ?? {};
  const flash = await readAuthFlash();
  const look = await getSessionLookup();
  const user = look.user;
  if (!user) redirect("/login");
  const state = reviewState(user.id);
  if (state.status === "rejected") redirect("/review/rejected");
  if (state.status === "none" || state.status === "approved") redirect("/app");

  const needsInfo = state.status === "needs_info";
  const tp = get<any>(`SELECT * FROM teacher_profiles WHERE user_id = ?`, user.id);
  const req = get<any>(
    `SELECT document_asset_id FROM verification_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
    user.id
  );
  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 560, padding: 26 }}>
      <h1 style={{ fontSize: "1.35rem" }}>
        {kashida(needsInfo ? "محتاجين استكمال بيانات" : "طلبك قيد المراجعة")}
      </h1>
      <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
        {justify(
          needsInfo
            ? "بنراجع طلبك، ومحتاجين منك استكمال بسيط قبل ما نقدر نعتمده."
            : "طلبك اتبعت لفريق نلمها. المراجعة بتتم عادةً خلال 48 ساعة من تاريخ إنشاء الحساب، وهتقدر تدخل حسابك أول ما يتم القبول. وفي الوقت ده تقدر تجهّز كورسك كمسودة."
        )}
      </p>
      {sp.saved ? (
        <div className="badge badge-ok" style={{ marginTop: 12 }}>{kashida("وصلنا استكمالك، ورجع للطابور")}</div>
      ) : null}
      {needsInfo && state.note ? (
        <div className="soft-panel" style={{ marginTop: 14 }}>
          <div className="xs muted">{kashida("المطلوب منك")}</div>
          <p className="small" style={{ marginTop: 4 }}>{state.note}</p>
        </div>
      ) : null}
      {req?.document_asset_id ? (
        <p className="small" style={{ marginTop: 14 }}>
          <a className="btn btn-outline btn-sm" href={`/api/files/${req.document_asset_id}`} target="_blank" rel="noopener">
            {kashida("عرض المستند اللي رفعته")}
          </a>
        </p>
      ) : null}
      {state.createdAt ? (
        <p className="xs muted" style={{ marginTop: 16 }}>
          {kashida("تاريخ الإرسال")}: {fmtDateTime(state.createdAt)}
        </p>
      ) : null}
      {needsInfo ? (
        <form action={resubmitVerificationAction} className="stack gap-12" style={{ marginTop: 18 }}>
          {flash.error || sp.error ? (
            <div className="badge badge-danger" style={{ alignSelf: "flex-start" }}>{kashida(flash.error ?? sp.error ?? "")}</div>
          ) : null}
          <div className="xs muted">{kashida("عدّل اللي محتاج تعديل وبعته تاني")}</div>
          <label className="field">
            <span className="label">{kashida("الاسم زي ما يظهر للطلاب")}</span>
            <input className="input" name="display_name" defaultValue={tp?.display_name ?? ""} required />
          </label>
          <label className="field">
            <span className="label">{kashida("التخصص")}</span>
            <input className="input" name="specialty" defaultValue={tp?.specialty ?? ""} required />
          </label>
          <label className="field">
            <span className="label">{kashida("المحافظة")}</span>
            <input className="input" name="governorate" defaultValue={tp?.governorate ?? ""} />
          </label>
          <label className="field">
            <span className="label">{kashida("سنين الخبرة")}</span>
            <input className="input" name="years" type="number" min="0" max="60" defaultValue={String(tp?.years_experience ?? 0)} />
          </label>
          <label className="field">
            <span className="label">{kashida("جملة تعريفية قصيرة")}</span>
            <input className="input" name="headline" defaultValue={tp?.headline ?? ""} />
          </label>
          <label className="field">
            <span className="label">{kashida("نبذة عنك")}</span>
            <textarea className="input" name="bio" rows={3} defaultValue={tp?.bio ?? ""} />
          </label>
          <div className="field">
            <DocumentDropzone optional label="مستند جديد (اختياري)" hint="لو سبتها فاضية، بنستخدم المستند اللي رفعته قبل كده." />
          </div>
          <label className="field">
            <span className="label">{kashida("رسالة لفريق المراجعة (اختياري)")}</span>
            <textarea className="input" name="note" rows={2} />
          </label>
          <SubmitButton className="btn btn-primary" pendingText="بيبعت…">{kashida("ابعت الاستكمال")}</SubmitButton>
        </form>
      ) : null}
      <div className="row gap-8 wrap" style={{ marginTop: 20 }}>
        <Link href="/help" className="btn btn-outline btn-sm">{kashida("مركز المساعدة")}</Link>
        <form action={logoutAction}>
          <SubmitButton className="btn btn-ghost btn-sm" pendingText="بيخرج…">{kashida("خروج")}</SubmitButton>
        </form>
      </div>
    </div>
  );
}
