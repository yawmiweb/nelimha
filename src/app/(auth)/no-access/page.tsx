import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { logoutAction } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "مفيش صلاحية | نِلِمّها" };

/**
 * الحساب اللي مالوش أي دور. صفحة واضحة بدل تحويلة صامتة:
 * بتقول المشكلة، وبترجّع صاحبها للدعم أو للخروج.
 */
export default async function NoAccessPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <div className="card card-pad" style={{ width: "100%", maxWidth: 560, padding: 26 }}>
      <h1 style={{ fontSize: "1.35rem" }}>الحساب ده مش متسجل على أي دور</h1>
      <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
        حسابك موجود، وانت مسجل الدخول بيه، بس مالوش صلاحية طالب ولا مدرس ولا ولي أمر. ده بيحصل
        لو الحساب اتعمل قبل ما نحدد دوره. كلّم الدعم وهو هيحدد دورك، وبعدها كل حاجة هتفتح عادي.
      </p>
      <div className="soft-panel" style={{ marginTop: 14 }}>
        <div className="xs muted">الحساب</div>
        <p className="small mono" style={{ marginTop: 4 }}>{user.phone ?? user.email ?? user.id}</p>
      </div>
      <div className="row gap-8 wrap" style={{ marginTop: 20 }}>
        <Link href="/help" className="btn btn-primary btn-sm">كلّم الدعم</Link>
        <Link href="/" className="btn btn-outline btn-sm">الرئيسية</Link>
        <form action={logoutAction}>
          <SubmitButton className="btn btn-ghost btn-sm" pendingText="بيخرج…">خروج</SubmitButton>
        </form>
      </div>
    </div>
  );
}
