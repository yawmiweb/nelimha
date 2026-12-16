import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { reviewState } from "@/lib/review";
import { logoutAction } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";
import { kashida, justify } from "@/lib/kashida";

export const metadata = { title: "حالة الطلب | نِلِمّها" };

const FMT = new Intl.DateTimeFormat("ar-EG", {
  timeZone: "Africa/Cairo",
  dateStyle: "long",
  timeStyle: "short",
});

export default async function ReviewRejectedPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const state = reviewState(user.id);
  if (state.status === "pending" || state.status === "needs_info") redirect("/review/pending");
  if (state.status !== "rejected") redirect("/app");

  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 560, padding: 26 }}>
      <h1 style={{ fontSize: "1.35rem" }}>{kashida("طلبك اترفض")}</h1>
      <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
        {justify("مقدرناش نعتمد الطلب المرة دي. السبب اللي كتبته الإدارة تحت، ولو في حاجة ناقصة تقدر تتواصل مع الدعم.")}
      </p>
      <div className="soft-panel" style={{ marginTop: 14 }}>
        <div className="xs muted">{kashida("سبب الرفض")}</div>
        <p className="small" style={{ marginTop: 4 }}>
          {state.note ? state.note : kashida("مفيش سبب مسجل. تواصل مع الدعم لو محتاج تعرف التفاصيل.")}
        </p>
      </div>
      {state.decidedAt ? (
        <p className="xs muted" style={{ marginTop: 16 }}>
          {kashida("تاريخ القرار")}: {FMT.format(new Date(state.decidedAt))}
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
