import Link from "next/link";
import { requireUser } from "@/lib/access";

export const metadata = { title: "الدور متوقف | نِلِمّها" };

export default async function RetiredRole() {
  const user = await requireUser("/app/retired");
  const freelancer = user.roles.some((r) => r.role === "freelancer");
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <div className="card card-pad stack gap-12">
        <h1 style={{ margin: 0, fontSize: 20 }}>{freelancer ? "منطقة الفريلانسر لسه مش جاهزة" : "الدور ده متوقف مؤقتًا"}</h1>
        <p className="small muted" style={{ margin: 0 }}>
          {freelancer
            ? "حسابك مسجل كفريلانسر، ومساحة الفريلانسر في المنصة لسه بتتبني. مش هتشوف لوحة طالب ولا بيانات حد تاني. لو محتاج حاجة دلوقتي، كلّم الدعم."
            : "مساحة الدور ده لسه مش جاهزة. لو انت طالب أو مدرس سجّل دخول بحسابك التاني، أو كلّم الدعم."}
        </p>
        <div className="row gap-8">
          <Link href="/app/support" className="btn btn-primary">كلّم الدعم</Link>
          <Link href="/" className="btn btn-outline">الرئيسية</Link>
        </div>
      </div>
    </div>
  );
}
