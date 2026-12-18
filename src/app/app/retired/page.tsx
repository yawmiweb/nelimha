import Link from "next/link";
import { requireUser } from "@/lib/access";

export const metadata = { title: "الدور متوقف | نِلِمّها" };

export default async function RetiredRole() {
  const user = await requireUser("/app/retired");
  const freelancer = user.roles.some((r) => r.role === "freelancer");
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <div className="card card-pad stack gap-12">
        <h1 style={{ margin: 0, fontSize: 20 }}>{freelancer ? "مساحة الفريلانسر لم تكتمل بعد" : "هذا الدور متوقف مؤقتًا"}</h1>
        <p className="small muted" style={{ margin: 0 }}>
          {freelancer
            ? "حسابك مسجل كفريلانسر، ومساحة الفريلانسر في المنصة لم تكتمل بعد. لن تظهر لك لوحة الطالب أو بيانات أي مستخدم آخر. إن كنت بحاجة إلى مساعدة الآن، تواصل مع الدعم."
            : "هذه المساحة لم تكتمل بعد. إن كان لديك حساب طالب أو مدرس، سجّل الدخول بالحساب الآخر، أو تواصل مع الدعم."}
        </p>
        <div className="row gap-8">
          <Link href="/app/support" className="btn btn-primary">تواصل مع الدعم</Link>
          <Link href="/" className="btn btn-outline">الرئيسية</Link>
        </div>
      </div>
    </div>
  );
}
