import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireUser } from "@/lib/access";
import { teacherAllowedPaths, teacherHomeFor } from "@/lib/team";
import { pathAllowed } from "@/lib/specialties";

/**
 * حارس منطقة المدرس: أي حساب مش مدرس ولا عضو فريق ولا إدارة بياخد 404،
 * وعضو الفريق بيفتح صفحات تخصصه بس، أي صفحة تانية 404 من هنا،
 * مش تحويلة ولا صفحة بيضا.
 */
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app/teacher");
  const roles = user.roles.map((r) => r.role as string);
  if (!roles.some((r) => ["teacher", "teacher_team", "admin"].includes(r))) notFound();
  const allowed = teacherAllowedPaths(user);
  if (allowed) {
    const pathname = (await headers()).get("x-pathname") ?? "";
    if (pathname && !pathAllowed(pathname, allowed)) {
      // لوحة التحكم نفسها مش صفحة عضو فريق: بنوديه لصفحة تخصصه بدل 404.
      if ((pathname.split("?")[0].replace(/\/+$/, "") || "/") === "/app/teacher") redirect(teacherHomeFor(user));
      notFound();
    }
  }
  return <>{children}</>;
}
