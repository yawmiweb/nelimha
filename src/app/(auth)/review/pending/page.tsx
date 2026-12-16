import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { reviewState } from "@/lib/review";
import { logoutAction } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { kashida, justify } from "@/lib/kashida";

export const metadata = { title: "طلبك قيد المراجعة | نِلِمّها" };

const FMT = new Intl.DateTimeFormat("ar-EG", {
  timeZone: "Africa/Cairo",
  dateStyle: "long",
  timeStyle: "short",
});

export default async function ReviewPendingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const state = reviewState(user.id);
  if (state.status === "rejected") redirect("/review/rejected");
  if (state.status === "none" || state.status === "approved") redirect("/app");

  const needsInfo = state.status === "needs_info";
  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 560, padding: 26 }}>
      <h1 style={{ fontSize: "1.35rem" }}>
        {kashida(needsInfo ? "محتاجين استكمال بيانات" : "طلبك قيد المراجعة")}
      </h1>
      <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
        {justify(
          needsInfo
            ? "بنراجع طلبك، ومحتاجين منك استكمال بسيط قبل ما نقدر نعتمده."
            : "طلبك اتبعت لفريق نلمها. المراجعة بتتم خلال 48 ساعة من تاريخ إنشاء الحساب، وهتقدر تدخل حسابك أول ما يتم القبول."
        )}
      </p>
      {needsInfo && state.note ? (
        <div className="soft-panel" style={{ marginTop: 14 }}>
          <div className="xs muted">{kashida("المطلوب منك")}</div>
          <p className="small" style={{ marginTop: 4 }}>{state.note}</p>
        </div>
      ) : null}
      {state.createdAt ? (
        <p className="xs muted" style={{ marginTop: 16 }}>
          {kashida("تاريخ الإرسال")}: {FMT.format(new Date(state.createdAt))}
        </p>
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
