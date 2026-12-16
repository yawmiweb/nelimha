import Link from "next/link";
import { requireUser } from "@/lib/access";

export const metadata = { title: "الدور متوقف | نِلِمّها" };

export default async function RetiredRole() {
  await requireUser("/app/retired");
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <div className="card card-pad stack gap-12">
        <h1 style={{ margin: 0, fontSize: 20 }}>الدور ده متوقف مؤقتًا</h1>
        <p className="small muted" style={{ margin: 0 }}>
          حساب الأكاديمية مش شغال دلوقتي. لو انت مدرس أو طالب سجّل دخول بحسابك التاني، أو كلّم الدعم.
        </p>
        <div className="row gap-8">
          <Link href="/app/support" className="btn btn-primary">كلّم الدعم</Link>
          <Link href="/" className="btn btn-outline">الرئيسية</Link>
        </div>
      </div>
    </div>
  );
}
