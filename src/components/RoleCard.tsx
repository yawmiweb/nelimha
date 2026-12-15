import Link from "next/link";
import { LayoutDashboard, ShieldCheck } from "lucide-react";
import { switchRoleAction } from "@/lib/actions/role";
import type { SessionUser } from "@/lib/auth";

const ROLE_AR: Record<string, string> = {
  student: "الطالب",
  parent: "ولي الأمر",
  teacher: "المدرس",
  teacher_team: "فريق المدرس",
  academy: "الأكاديمية",
  admin: "الإدارة",
  support: "الدعم",
};

const HOME: Record<string, string> = {
  student: "/app/student",
  parent: "/app/parent",
  teacher: "/app/teacher",
  teacher_team: "/app/teacher",
  academy: "/app/academy",
  admin: "/app/admin",
  support: "/app/admin/tickets",
};

export function RoleCard({ user }: { user: SessionUser }) {
  const current = user.primary_role;
  const others = user.roles.map((r) => r.role).filter((r) => r !== current);
  return (
    <div className="role-card">
      <span className="role-card-ico"><LayoutDashboard size={18} /></span>
      <div className="role-card-text">
        <div className="small strong">أنت الآن تستخدم لوحة {ROLE_AR[current] ?? current}</div>
        <div className="xs muted">
          {others.length
            ? "حسابك فيه أكتر من دور — اختار اللوحة اللي تحب تشتغل منها."
            : "كل الصفحات اللي بتفتحها من هنا بتخص دورك ده."}
        </div>
      </div>
      {others.length ? (
        <div className="row gap-6 wrap">
          {others.map((r) => (
            <form key={r} action={switchRoleAction}>
              <input type="hidden" name="role" value={r} />
              <button type="submit" className="btn btn-outline btn-sm">لوحة {ROLE_AR[r] ?? r}</button>
            </form>
          ))}
        </div>
      ) : (
        <Link href={HOME[current] ?? "/app"} className="btn btn-ghost btn-sm"><ShieldCheck size={14} /> لوحتك</Link>
      )}
    </div>
  );
}
